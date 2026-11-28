use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use hound::{SampleFormat, WavSpec, WavWriter};
use rubato::{
    Resampler, SincFixedIn, SincInterpolationParameters, SincInterpolationType, WindowFunction,
};
use std::io::Cursor;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

pub enum AudioCommand {
    Start(Option<String>, mpsc::Sender<Result<(), String>>),
    Stop(mpsc::Sender<(Vec<u8>, f64)>), // Returns (WAV bytes in RAM, duration_sec)
    Cancel,
}

pub fn list_input_devices() -> Result<Vec<String>, String> {
    let host = cpal::default_host();
    let devices = host.input_devices().map_err(|e| e.to_string())?;
    let mut names = Vec::new();
    for dev in devices {
        if let Ok(name) = dev.name() {
            if !names.contains(&name) {
                names.push(name);
            }
        }
    }
    Ok(names)
}

pub struct AudioRecorder {
    tx: Mutex<mpsc::Sender<AudioCommand>>,
    is_recording: Arc<AtomicBool>,
}

impl Default for AudioRecorder {
    fn default() -> Self {
        Self::new()
    }
}

impl AudioRecorder {
    pub fn new() -> Self {
        let (tx, rx) = mpsc::channel::<AudioCommand>();
        let is_recording = Arc::new(AtomicBool::new(false));
        let is_rec_clone = Arc::clone(&is_recording);

        // Dedicated background thread so cpal::Stream stays on its owning thread
        thread::spawn(move || {
            let host = cpal::default_host();
            let mut active_stream: Option<cpal::Stream> = None;
            let samples_buffer: Arc<Mutex<Vec<f32>>> = Arc::new(Mutex::new(Vec::new()));
            let mut sample_rate: u32 = 48000;
            let mut channels: u16 = 1;
            let mut start_time = Instant::now();
            const MAX_RECORDING_DURATION: Duration = Duration::from_secs(300); // 5-minute auto-stop

            while let Ok(cmd) = rx.recv() {
                match cmd {
                    AudioCommand::Start(selected_device, reply_tx) => {
                        if let Ok(mut buf) = samples_buffer.lock() {
                            buf.clear();
                        }
                        start_time = Instant::now();

                        let target_device = if let Some(ref name) = selected_device {
                            let trimmed = name.trim();
                            if !trimmed.is_empty() && trimmed != "Auto-detect (Default)" {
                                host.input_devices().ok().and_then(|mut devs| {
                                    devs.find(|d| d.name().map(|n| n == *trimmed).unwrap_or(false))
                                })
                            } else {
                                None
                            }
                        } else {
                            None
                        };

                        let device = match target_device.or_else(|| host.default_input_device()) {
                            Some(d) => d,
                            None => {
                                let _ = reply_tx.send(Err(
                                    "No audio input device found. Please connect a microphone."
                                        .to_string(),
                                ));
                                continue;
                            }
                        };

                        let config = match device.default_input_config() {
                            Ok(c) => c,
                            Err(e) => {
                                let _ = reply_tx.send(Err(format!(
                                    "Failed to get microphone input configuration: {e}"
                                )));
                                continue;
                            }
                        };

                        sample_rate = config.sample_rate().0;
                        channels = config.channels();
                        let buf_clone = Arc::clone(&samples_buffer);
                        let is_rec_cb = Arc::clone(&is_rec_clone);

                        let stream_res = match config.sample_format() {
                            cpal::SampleFormat::F32 => device.build_input_stream(
                                &config.into(),
                                move |data: &[f32], _: &_| {
                                    if start_time.elapsed() >= MAX_RECORDING_DURATION {
                                        is_rec_cb.store(false, Ordering::SeqCst);
                                        return;
                                    }
                                    if let Ok(mut buf) = buf_clone.lock() {
                                        buf.extend_from_slice(data);
                                    }
                                },
                                |err| eprintln!("Audio stream error: {err}"),
                                None,
                            ),
                            cpal::SampleFormat::I16 => device.build_input_stream(
                                &config.into(),
                                move |data: &[i16], _: &_| {
                                    if start_time.elapsed() >= MAX_RECORDING_DURATION {
                                        is_rec_cb.store(false, Ordering::SeqCst);
                                        return;
                                    }
                                    if let Ok(mut buf) = buf_clone.lock() {
                                        for &s in data {
                                            buf.push(s as f32 / i16::MAX as f32);
                                        }
                                    }
                                },
                                |err| eprintln!("Audio stream error: {err}"),
                                None,
                            ),
                            unsupported => {
                                let _ = reply_tx.send(Err(format!(
                                    "Unsupported microphone sample format: {unsupported:?}"
                                )));
                                continue;
                            }
                        };

                        match stream_res {
                            Ok(stream) => {
                                if let Err(e) = stream.play() {
                                    let _ = reply_tx.send(Err(format!(
                                        "Failed to activate microphone audio stream: {e}"
                                    )));
                                    continue;
                                }
                                active_stream = Some(stream);
                                is_rec_clone.store(true, Ordering::SeqCst);
                                let _ = reply_tx.send(Ok(()));
                            }
                            Err(e) => {
                                let _ = reply_tx.send(Err(format!(
                                    "Failed to build microphone audio stream: {e}"
                                )));
                                continue;
                            }
                        }
                    }
                    AudioCommand::Stop(reply_tx) => {
                        // Drop the stream immediately to stop recording
                        drop(active_stream.take());
                        is_rec_clone.store(false, Ordering::SeqCst);
                        let duration_sec = start_time.elapsed().as_secs_f64();

                        let raw_samples = samples_buffer
                            .lock()
                            .map(|b| b.clone())
                            .unwrap_or_default();
                        let wav_bytes =
                            encode_to_16khz_mono_wav(&raw_samples, sample_rate, channels);
                        let _ = reply_tx.send((wav_bytes, duration_sec));
                    }
                    AudioCommand::Cancel => {
                        drop(active_stream.take());
                        is_rec_clone.store(false, Ordering::SeqCst);
                        if let Ok(mut buf) = samples_buffer.lock() {
                            buf.clear();
                        }
                    }
                }
            }
        });

        Self {
            tx: Mutex::new(tx),
            is_recording,
        }
    }

    pub fn start(&self, device_name: Option<String>) -> Result<(), String> {
        let (reply_tx, reply_rx) = mpsc::channel();
        self.tx
            .lock()
            .map_err(|e| e.to_string())?
            .send(AudioCommand::Start(device_name, reply_tx))
            .map_err(|e| e.to_string())?;

        reply_rx.recv().map_err(|e| e.to_string())?
    }

    pub fn stop(&self) -> Result<(Vec<u8>, f64), String> {
        let (reply_tx, reply_rx) = mpsc::channel();
        self.tx
            .lock()
            .map_err(|e| e.to_string())?
            .send(AudioCommand::Stop(reply_tx))
            .map_err(|e| e.to_string())?;

        reply_rx.recv().map_err(|e| e.to_string())
    }

    pub fn cancel(&self) -> Result<(), String> {
        self.tx
            .lock()
            .map_err(|e| e.to_string())?
            .send(AudioCommand::Cancel)
            .map_err(|e| e.to_string())
    }

    pub fn is_recording(&self) -> bool {
        self.is_recording.load(Ordering::SeqCst)
    }
}

/// Mixes multi-channel audio down to Mono
pub fn mix_down_to_mono(samples: &[f32], channels: u16) -> Vec<f32> {
    let ch = channels.max(1) as usize;
    if ch == 1 {
        return samples.to_vec();
    }
    samples
        .chunks(ch)
        .map(|frame| frame.iter().sum::<f32>() / (ch as f32))
        .collect()
}

/// Resamples mono audio to 16kHz using rubato bandlimited sinc interpolation with low-pass filtering
pub fn resample_to_16khz(mono: &[f32], src_rate: u32) -> Vec<f32> {
    let target_rate = 16000u32;
    if src_rate == target_rate || mono.is_empty() {
        return mono.to_vec();
    }

    let params = SincInterpolationParameters {
        sinc_len: 256,
        f_cutoff: 0.95,
        interpolation: SincInterpolationType::Linear,
        oversampling_factor: 128,
        window: WindowFunction::BlackmanHarris2,
    };

    let chunk_size = 1024;
    let resample_ratio = target_rate as f64 / src_rate as f64;

    let mut resampler = match SincFixedIn::<f32>::new(
        resample_ratio,
        2.0,
        params,
        chunk_size,
        1,
    ) {
        Ok(r) => r,
        Err(e) => {
            eprintln!("Failed to initialize rubato sinc resampler: {e}. Falling back to copy.");
            return mono.to_vec();
        }
    };

    let mut output = Vec::with_capacity((mono.len() as f64 * resample_ratio).ceil() as usize);
    let mut pos = 0;
    while pos < mono.len() {
        let take = (mono.len() - pos).min(chunk_size);
        let mut chunk = mono[pos..pos + take].to_vec();
        if chunk.len() < chunk_size {
            chunk.resize(chunk_size, 0.0);
        }
        let waves_in = vec![chunk];
        match resampler.process(&waves_in, None) {
            Ok(waves_out) => {
                if let Some(first_ch) = waves_out.first() {
                    let expected_frames = ((take as f64) * resample_ratio).round() as usize;
                    let valid_len = expected_frames.min(first_ch.len());
                    output.extend_from_slice(&first_ch[..valid_len]);
                }
            }
            Err(e) => {
                eprintln!("Resample processing error: {e}");
                break;
            }
        }
        pos += take;
    }
    output
}

/// Mixes down to mono, resamples to 16kHz, and encodes to in-memory 16-bit PCM WAV (no disk I/O)
pub fn encode_to_16khz_mono_wav(samples: &[f32], src_rate: u32, channels: u16) -> Vec<u8> {
    let mono = mix_down_to_mono(samples, channels);
    let resampled = resample_to_16khz(&mono, src_rate);

    let spec = WavSpec {
        channels: 1,
        sample_rate: 16000,
        bits_per_sample: 16,
        sample_format: SampleFormat::Int,
    };

    let mut cursor = Cursor::new(Vec::with_capacity(resampled.len() * 2 + 44));
    if let Ok(mut writer) = WavWriter::new(&mut cursor, spec) {
        for &sample in &resampled {
            let clamped = sample.clamp(-1.0, 1.0);
            let pcm_i16 = (clamped * (i16::MAX as f32)) as i16;
            let _ = writer.write_sample(pcm_i16);
        }
        let _ = writer.finalize();
    }

    cursor.into_inner()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mono_mixdown() {
        // Test single channel pass-through
        let mono_input = vec![0.1, 0.2, -0.3, 0.4];
        let res = mix_down_to_mono(&mono_input, 1);
        assert_eq!(res, mono_input);

        // Test stereo downmix: [L1, R1, L2, R2] -> [(L1+R1)/2, (L2+R2)/2]
        let stereo_input = vec![1.0, 0.0, 0.5, 0.5, -0.8, 0.8];
        let mixed = mix_down_to_mono(&stereo_input, 2);
        assert_eq!(mixed.len(), 3);
        assert!((mixed[0] - 0.5).abs() < 1e-6);
        assert!((mixed[1] - 0.5).abs() < 1e-6);
        assert!((mixed[2] - 0.0).abs() < 1e-6);

        // Test 4-channel surround downmix
        let quad_input = vec![1.0, 1.0, 1.0, 1.0];
        let quad_mixed = mix_down_to_mono(&quad_input, 4);
        assert_eq!(quad_mixed.len(), 1);
        assert!((quad_mixed[0] - 1.0).abs() < 1e-6);
    }

    #[test]
    fn test_resample_output_length() {
        // 1 second of 48000 Hz audio -> should resample to ~16000 samples (within 1%)
        let src_48k = vec![0.1f32; 48000];
        let res_16k = resample_to_16khz(&src_48k, 48000);
        let diff = (res_16k.len() as i32 - 16000).abs();
        assert!(
            diff < 160,
            "Expected ~16000 samples from 48kHz, got {}",
            res_16k.len()
        );

        // 1 second of 44100 Hz audio -> should resample to ~16000 samples (within 1%)
        let src_44k = vec![0.2f32; 44100];
        let res_44k = resample_to_16khz(&src_44k, 44100);
        let diff_44k = (res_44k.len() as i32 - 16000).abs();
        assert!(
            diff_44k < 160,
            "Expected ~16000 samples from 44.1kHz, got {}",
            res_44k.len()
        );

        // 16kHz audio should pass through unchanged
        let src_16k = vec![0.3f32; 16000];
        let res_same = resample_to_16khz(&src_16k, 16000);
        assert_eq!(res_same.len(), 16000);

        // Test encode_to_16khz_mono_wav produces valid WAV header (44 bytes + PCM data)
        let wav_bytes = encode_to_16khz_mono_wav(&src_48k, 48000, 2);
        assert!(wav_bytes.len() > 44);
        assert_eq!(&wav_bytes[0..4], b"RIFF");
        assert_eq!(&wav_bytes[8..12], b"WAVE");
    }
}
