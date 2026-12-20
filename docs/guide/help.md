# When something goes wrong

[Back to the guide](README.md)

Start with **System check**: a row that is not ready says why and has the button for it. **Tasks** has a **Log** button for every task.

| What you see | What to do |
|---|---|
| "Windows protected your PC" | The setup file has no paid certificate. **More info**, then **Run anyway** |
| VEditor asks for a projects folder again | The folder may be on a drive that is not connected. Connect it, or choose another one |
| A model is missing, or Offline mode stopped a step | Press **Install** under the message, then start the step again. Or switch Offline mode off in Settings, Models |
| A download stopped or failed | **Retry**. Check the internet connection, and the free disk space at the top of Settings, Models |
| The engine folder was not found | Settings, Tools, Engine folder, **Use default**. If that does not help, run the setup file again |
| Remotion is not installed | System check, Remotion, **Install** |
| A tool was installed but does not answer | Restart VEditor, then Windows |
| winget is missing | Get **App Installer** from the Microsoft Store |
| The graphics memory is full | Close Premiere, games and browsers that play video. Or switch off **Use the graphics card** in Settings, Rendering. Cloned voices need the card |
| A task does not start | One heavy task runs at a time. **Tasks** shows what it waits for |
| The AI does not answer, or is at its limit | Settings, AI provider: check that you are signed in, or let the other one take over |
| The microphone can not be used | Windows Settings, Privacy & security, Microphone: let desktop apps use it |
| A cloned voice does not sound like you | Record again in a quiet room, with noise suppression off and the same distance to the microphone. Read more lines |
| Urdu comes out wrong | Write Urdu in Urdu letters, and English words in English letters |
| Urdu on screen is in the wrong font | Settings, General: choose the Jameel Noori Nastaleeq Kasheeda font file |
| A project is not in the list | It is not deleted. Projects, **Open a folder**, and choose its folder |
| "Not saved" | The disk may be full, or another program holds the file. Fix that and change something, and it saves again |

For help from someone else: Settings, General, **Copy diagnostics**, then paste it into a message. Read it first, because it can hold folder names.

## Questions

**Does it cost anything?** VEditor does not. It uses your own Claude or ChatGPT subscription. Remotion is free for one person and small teams.

**What leaves my PC?** What the AI needs for a step: your topic, sources, script and pictures of scenes. Recordings and cloned voices stay here.

**Does it work offline?** Voices, transcripts, cutting and rendering do, once their models are here and the fonts of the style were loaded
once. Research, scripts and storyboards need the internet.

**May I use the videos commercially?** The licences of the built-in voices and of the English cloned voice allow it. The Urdu voice does not:
it is for non-commercial use only. Check the licence of every picture and song you add yourself.

**Can I clone somebody else's voice?** Only with their permission.

**Why do I need so much disk space?** The program is small. The models and the engine parts are not. Settings, Storage shows each model.

**Does it work without an NVIDIA card?** Partly. Built-in voices and English transcripts have optional engines for the processor, which are not
tested yet. Cloned voices need the card.

## Word list

| Word | Means |
|---|---|
| Brief | The choices for one video |
| Engine | The part of VEditor that draws, speaks and renders |
| Model | A file that has learned to do one thing, such as speaking or writing down speech |
| Offline mode | No model is downloaded without you asking |
| Render | Making the final video file |
| Safe zone | The part of a vertical video that no app puts buttons over |
| SRT, VTT | Subtitle files that YouTube and other sites read |
| Take | One reading of a line |
| Track | One kind of graphics or sound, which can be shown and exported alone |
| Transcript | Everything that is said, with times |
| XML | The file that brings the timeline into Premiere |
