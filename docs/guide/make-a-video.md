# Make a video

[Back to the guide](README.md)

Press **New video**, give it a name and choose where it starts:

| Source | For | Steps |
|---|---|---|
| Topic | You have an idea. VEditor finds facts and writes the script | Brief, Research, Script, Storyboard, Animate and preview, Export |
| Script or transcript | You have the words. With time codes, the animations follow them exactly | Brief, Script, Storyboard, Animate and preview, Export |
| My footage | You have a recording of somebody talking | Brief, Talking head, Script, Storyboard, Animate and preview, Export |

Nothing is animated or exported before you approve it, and you can always go back.

## Brief

- **Direction**: tone, audience, anything the AI should know
- **Format**: 16:9, 9:16 or both. 9:16 gets a layout of its own, centred in the safe zones
- **Length**, for a topic: up to 20 minutes, with ready lengths for TikTok, Instagram, Facebook and YouTube Shorts
- **Language**: English or Urdu
- **Names and special words**: spelled your way in transcripts and subtitles
- **Style**, **Colours and fonts**, **Voice** with its way of speaking, and **Sound effects**
- **Tracks**: which kinds of graphics to make. T1 Animations, T2 Lists, T3 Titles, T4a Image research, T4b Image animations, T5 Voiceover
- **Subtitles**: on or off, and how they look. The 12 styles are Word pop, Karaoke, Line, Boxed, Highlight, Bold, Pill, Reveal, Two lines,
  Clean, Minimal and One word. They stay clear of the buttons that TikTok, Reels and Shorts put over a video

## Research

Add what you have first, if you like: links, YouTube videos, PDFs, documents, pictures, recordings, folders or a note. **Start the research**
reads those, then searches the web. Every fact comes back with its source and date. Tick the ones the script may use, correct them, add your
own, ask for more, and choose an opening line. Then approve.

## Script

For a topic it is written from the ticked facts only, with a mark that opens the source. Change any line, or press **Rewrite** and write what
a section should do instead.

For your own words, paste them, choose a file (text, Word, Markdown, SRT, VTT or JSON with word times), or take a saved transcript. VEditor
sees by itself whether there are time codes. If the times are per block only, attach the recording and every word gets its exact time.

## Storyboard

One card per scene, with a still in your style. **Approve** it, or press **Change it** and write what should change. Only scenes with a note
are made again.

Where a scene needs a picture or clip, drop a file on it or press **Link files**. It is copied into the project, and your own file stays.

- **Suggest free ones** shows links with their licence. VEditor does not download them: open one, download it there, then link it.
- **Camera** sets how a picture moves, and marks the spot that matters.
- For a web page, give the address and the words to mark. VEditor takes the picture and the camera goes to those words.

## Animate and preview

**Make the moving tracks** lets the voice read and puts everything in time. Then:

- **Watch** all of it or one track, in each format, with the buttons of TikTok, Reels or Shorts over it if you want.
- **Click a spot** in the picture and write what should change. Only that scene changes.
- **Let the AI look it over** leaves notes where it finds something wrong.
- **Voice**: how it is read, for everything or one line. More in [Voices](voices.md#change-how-a-video-is-read).
- **Subtitles**: read them once, and click a line to correct it.
- **Name titles**: who is speaking, at the moment you choose.
- **Music and sounds**: your own music, its loudness, and how far it goes down under the voice. **Put the cuts on the beat** moves each cut a
  little. **Suggest sounds** adds a few effects, and **Add one at this moment** takes one from your folder or makes it from your words.
- **Undo** and the list of versions: every change is kept, and you can go back to any of them.

**Check for flashing** measures the video for fast flashing, which can cause seizures in some people. Then approve the tracks.

## Export

Choose an approved version, the shapes, and what to make:

| | What you get |
|---|---|
| The whole video | An MP4 ready to upload, with or without subtitles in the picture |
| Premiere timeline | An XML file with every track on its own layer and every graphic its own clip. The voice, music and sound effects have tracks of their own. In Premiere: File, Import |
| Tracks as files of their own | Chosen tracks with a transparent background, as ProRes 4444 (Premiere, After Effects, DaVinci Resolve) or WebM (web, CapCut), or as MP4 on the background of your style |
| Always | SRT and VTT subtitles, a transcript, and `Credits.txt` |

Every export gets a folder of its own, and earlier ones are never replaced. The Premiere timeline is checked as a file, but has not been
opened in Premiere itself yet.

## Talking head

For **My footage**. VEditor works on a checked copy, so your recording is never changed.

1. The silences are already out. Four sliders set how: silence level, shortest pause to cut, room around speech, and audio crossfade.
2. **Make the transcript**, then cut or put back any line. **Find mistakes with AI** marks retakes and mistakes. It sends only the text.
3. Drag over the sound to cut or keep any other part.
4. **Cut the video** makes the MP4, subtitles and a Premiere file. The picture is a hard cut, the sound a Constant Power crossfade.
5. Go on to the Script and Storyboard to put graphics beside you or over the whole picture.

## Transcribe

In the sidebar. Choose a video or sound file, its language, and names it should spell right. You get every word with its time. Words Whisper
was not sure of are marked, and a click on a line corrects it. It is saved as JSON, SRT, VTT and text. **Use for animations** starts a video
from it.

## Finished videos

In the sidebar, with the finished videos of all your projects.
