// Fields the next phases add to a project's project.json. The app already keeps fields it does not know, so a project
// made today opens unchanged later.

/** Something he gives Claude to read first when it researches and writes. Claude's own web research comes after. */
export type Source = {
  /** link: a web page, or a YouTube or other video. file: PDF, document, text, transcript. */
  kind: 'link' | 'file' | 'image' | 'video' | 'folder' | 'note';
  /** The URL, the words of a note, or a path on this PC. Files are read where they are, never moved or changed. */
  at: string;
  note?: string;
};

/** A note made in the preview. Pausing fills in the time and the scene by itself. */
export type PreviewNote = {
  id: string;
  at: number; // seconds
  scene: string;
  track: string;
  text: string;
  state: 'open' | 'applied' | 'undone';
  /** Where in the picture he clicked, 0 to 1 from the left and from the top, and in which shape. */
  spot?: [number, number];
  shape?: string;
  /** Found by the AI when it looked the video over. */
  by?: 'ai';
  /** The version this note led to, and what the AI says it changed. */
  version?: number;
  said?: string;
};

/** Every version is kept, so any approved one can be exported, not only the newest. */
export type Version = {
  number: number;
  created: number;
  /** The version of the moving tracks it was made from: tracks/versions/<cut>/<n>.json. */
  film: number;
  approved: boolean;
  /** Finished files by format, once exported: renders/v<number>/... */
  files: Partial<Record<'16:9' | '9:16', string>>;
};

export type LaterFields = {versions?: Version[]};
