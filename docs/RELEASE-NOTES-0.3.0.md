# VEditor 0.3.0

This update brings a plan you approve before anything is drawn, a check that fixes each animation before you see it,
full-screen B-roll over a talking head, and a new 3D style.

## Make a video

- **One start box on Home.** Paste an idea, a script or a transcript, or drop in a video, links or files. VEditor
  says how it read them, you can correct it, and links and files are kept as sources.
- **Animation plan (new step).** Before anything is drawn, VEditor reads everything and proposes a plan, track by
  track: story, lists, titles, pictures, captions and sounds. You approve it or write what to change.
- **Layered tracks.** Titles, lists and pictures sit on tracks of their own over the scenes. Each one exports on its
  own, so you can arrange them in Premiere.
- **Animate any video.** VEditor looks at a recording (the kind of video, faces, text on screen, free space) and plans
  for that kind of video.
- **Full-screen B-roll over a talking head** is now the default. Each idea gets its own screen, big and centred, cut
  on the words, about one every 3 seconds. Your own photos come first. A name said over a photo becomes the photo's
  tag. Cards beside the speaker are still a choice in the Brief.
- **Research starts by itself.** An idea typed into the start box is researched at once. Facts with no link, or
  where sources disagree, are marked and left unticked.
- **Reference folders.** Point VEditor at your own notes, rules, SOPs and pictures (Settings, Folders). They go with
  the plan, each new animation, the script and the social posts, and are only read. Animations, What the AI reads,
  shows them.
- **How busy.** Choose Calm, Normal or Busy. Calm is the default: fewer things on screen, more space, longer holds.

## Animations

- **Check and fix.** VEditor looks at every animation it makes, in every style, and fixes what it finds. Then it
  checks again before handing it over. The verdict and its reasons are on each animation's card. You can turn it off,
  and Settings lets you choose 1 to 5 checks (2 by default). It also catches screens that look nearly empty.
- **Saved animations stay as good.** A saved animation made for the same style, shape and words is used as it is.
  When one is drawn again, the new one is checked against the saved one, and the richer of the two is kept.
- **No screens of words alone.** A line that would have been words only gets a drawing of what it means.
- **Tell it what to change.** Each animation's card has a note box. VEditor remakes the animation with your note,
  checks it again, and remembers the note for the next video of the same kind.
- **Characters drawn in the video's style.** Line styles draw people in the style's ink, and other styles use their
  own colours. A story's characters look the same in every scene, and their mouths follow the voice.
- **Your own pictures.** Every picture place takes several pictures or clips. Your media library is searched first,
  and then free sources, with the source and licence of every picture kept.

## Styles

- **3D motion (new).** Clean 3D like a product film: rounded objects in glass and satin, soft studio light, a
  camera that glides. Every chart, list and title is built in real 3D. Words stay flat and sharp on top, in your fonts.
  - It renders about 2 to 3 times slower and uses the graphics card.
  - On a transparent track, the studio background is a layer of its own, for animations VEditor designs too.
  - Every object is built by VEditor. Nothing is downloaded and nothing new is installed.
- **Three more styles:** Explainer 1, Script scenes 1 and Hook 1. The opening of a video may use a style of its own.
- **New animations in real 3D.** The Three.js motion skill now comes with VEditor. A new animation made for a 3D
  style can use real 3D, safely: the 3D parts it is given cannot load anything from outside.

## Subtitles and titles

- Subtitles can be turned on or off, in the kind you choose, with punctuation on or off. Punctuation off also
  applies to the SRT and VTT files.
- Titles have a gallery of looks and calmer ways in and out, and you can save title styles of your own.
- Middle subtitles move to the bottom over full-screen graphics, so they never sit on the subject.
- Subtitles without a box sit on a soft plate in the page colour, so a drawing's lines never run through the words.

## Also new

- Social posts for each platform on the Export page.
- A voice for each character on the Animation plan, with a warning when two share one.
- A No text on screen switch, which also leaves out the subtitle files.
- Rhubarb Lip Sync as an optional engine for mouths that follow the voice (MIT, downloaded only when you install it).
- The computer stays awake while a task runs (Settings, Rendering).
- The App animations setting: Follow Windows, Full, Reduced or Off.

## Fixes

- A name-tag or title animation no longer replaces the scene under it.
- A number card no longer repeats its number in words.
- A picture place that's still empty gives its time to the scene before it.
- Two renders making the same bundle at once no longer clash.
- A number or chart planned on the lists track is now its own beat instead of being lost.
- Renders use the graphics card for WebGL, so 3D storyboard pictures always draw.

## Install

Download `VEditor-0.3.0-setup.exe` below and run it. On 0.2.0, run it over the old one: your settings, voices, own
styles and projects stay. If Windows shows **Windows protected your PC**, click **More info**, then **Run anyway**.
