# Future Local & Cloud AI Audio Integration Setup

This guide documents how to add **custom voice cloning (RVC / Applio)** and **text/lyric-to-full-song generation (ACE-Step 1.5 & DiffRhythm)** alongside Vibba Studio's built-in **Local Vault / Gemini / OpenAI / Ollama Co-Writer**.

---

## Current Built-In AI Capabilities (Active in Vibba v0.1.3)
- **Lyrics Drawer → `Expand Draft`**: Locks your 2–6 line draft as `[HOOK — DRAFT CORE]` and builds `[INTRO] / [VERSE 1] / [CHORUS] / [VERSE 2] / [OUTRO]` grounded in Vibba's Style Dictionary and Vault Vols 01–08 (`160` songs).
- **Lyrics Drawer → `Remix Vault`**: Cross-blends hooks, cadences, and imagery from saved Vault tracks into a new hybrid song.
- **Lyrics Drawer → `AI` Button**: Works zero-key offline via the Local Vault Engine, or optionally connects **Google Gemini (`gemini-2.5-flash`)**, **OpenAI / compatible**, or **Local Ollama (`http://127.0.0.1:11434`)**.
- **Lyrics Drawer → `Vault` → `Remix Vocals`**: Scans recorded vocal stems across your Studio sessions, chops them to the project BPM grid, and applies octave/harmony pitch shifts & reverse-chop accents over your active beat.

---

## Machine Architecture Notes (Intel `x86_64` vs. Apple Silicon / Cloud GPU)
- **Intel Mac (`i7-9750H x86_64`, 16 GB RAM):**
  - Best suited for **Applio (RVC `x64`) inference** (converting dry Studio vocal exports into alternate tones/doubles).
  - Full-song diffusion (**ACE-Step 1.5**, **DiffRhythm**) runs strictly on CPU on Intel macOS (no CUDA, no Apple Silicon MPS/MLX) and requires **10–25+ GB free disk space** + older pinned PyTorch wheels (`torch <= 2.2.x` for Intel macOS).
- **Apple Silicon (`M1–M4`) or Cloud GPU (`RunPod` / `Modal` / `Colab`):**
  - Runs **ACE-Step 1.5** (`--device mps --lm-backend mlx` on Mac or CUDA on GPU) and **DiffRhythm** in seconds.

---

## 1. Applio (RVC — Vocal Cloning & Harmony Layering)
*Recommended local starting point on Intel `x64` Mac.*

1. **Desktop App (Easiest):** Download the **macOS `x64` (Intel)** or **`arm64` (Apple Silicon)** release from https://applio.org, move `Applio.app` into `/Applications`, and clear quarantine if needed:
   ```bash
   xattr -cr /Applications/Applio.app
   ```
2. **Or Install from Source (Gradio UI / Local HTTP):**
   ```bash
   brew install git cmake rust protobuf libsndfile espeak-ng portaudio openblas
   mkdir -p ~/dev/ai && cd ~/dev/ai
   git clone https://github.com/IAHispano/Applio.git
   cd Applio
   ./run-install.sh
   ./run-applio.sh
   ```
3. **Vibba Studio Workflow:**
   - Export any vocal track via **Right-Click Track → `Export as Audio`** (WAV).
   - Run through Applio inference (trained on clean BIGTROUPER takes or harmony targets).
   - Drag the converted `.wav` back onto `Ad-Libs` / `Angelic` in Vibba Studio.

---

## 2. ACE-Step 1.5 (Lyric Draft → Full Instrumental + Vocals)
*Requires ~15 GB free disk space & Python 3.11 (`uv`).*

```bash
# Install uv package manager
curl -LsSf https://astral.sh/uv/install.sh | sh
exec $SHELL

mkdir -p ~/dev/ai && cd ~/dev/ai
git clone https://github.com/ACE-Music/ACE-Step-1.5.git
cd ACE-Step-1.5
uv sync

# Launch on Intel CPU:
uv run python profile_inference.py --device cpu

# Or on Apple Silicon (M1-M4) with API server:
./start_api_server_macos.sh
```

---

## 3. DiffRhythm (`.lrc` Timestamped Lyric-to-Song Diffusion)
*Requires ~12 GB free disk space, Python 3.10, and `espeak-ng`.*

```bash
brew install espeak-ng
uv python install 3.10

mkdir -p ~/dev/ai && cd ~/dev/ai
git clone https://github.com/ASLP-lab/DiffRhythm.git
cd DiffRhythm
uv venv --python 3.10 .venv
source .venv/bin/activate
pip install -r requirements.txt
```

> **Tip:** Every Vibba Studio **Release Pack** already generates an `.lrc` file (`07_<Title>_Lyrics.lrc`) that matches timestamped lyric-to-song pipelines.

---

## Planned Direct Vibba Bridge (Next Milestone)
- Expose an endpoint URL field inside Studio (`http://127.0.0.1:8001` for ACE-Step API or Cloud GPU URL) to send `[title, draft/lyrics, bpm, musicalKey]` from the Lyrics Drawer and auto-import the rendered beat/vocal stems directly onto the Studio timeline.
