"""What the planner may put on screen. Mirrors src/components/registry.tsx in the Remotion app.
Times inside props (`at`, `lineAt`, ...) are seconds from the overlay's own start."""

OVERLAYS = {
    # --- data (both modes) ---
    "BigStat": "One huge number that counts up. props: value, prefix?, suffix?, label?, source?, color?('primary'|'negative'|'info'|'alt'), position?",
    "BeforeAfter": "Old value struck through, new value counts in. props: before, after, unit?, label?, source?",
    "BarCompare": "Horizontal bars growing in turn; last bar in accent. props: title?, unit?, bars:[{label,value,color?}], source?",
    "CountingGrid": "Squares fill one by one, 'x of N'. props: total, filled, columns?, label?",
    "StatCounter": "Small card with a counter plus side words. props: kicker, to, settle?, side:[words]",
    "ProgressCounter": "Dots '3/10'. props: current, total, label?",
    "LineChart": "Line strokes on, end value pops. props: points:[n], labels?:[str], title?, unit?, source?",
    # --- text cards ---
    "TypewriterCard": "Quote/post/log typed in mono. props: header?, text, footer?",
    "QuoteHighlight": "Quote with a marker sweep on the key phrase. props: before?, highlight, after?, source?",
    "AgendaList": "'Today' roadmap list. props: title?, items:[str], active?",
    "WatchList": "'What to watch' list. props: title?, items:[str]",
    "Checklist": "Items brighten and get a check as they are said. props: header?, items:[{text, at?}]",
    "PillTags": "Tags appear one at a time as they are said. props: header?, kicker?, tags:[{text, at?}], note?, noteAt?",
    "CodePanel": "File tab + code typed line by line. props: file?, lines:[str]",
    "PromptBar": "Chat input with a typed prompt and a done check. props: text, prefix?, done?",
    "MockInput": "Fake app card (title, prompt field, button), optional strike-through. props: title, prompt, button?, strike?, strikeAt?",
    "SpineList": "Numbered 01/02/03 list on a gold vertical line with a media card per item. props: items:[{label, media?, at?}]",
    "FlowDiagram": "From-node -> box with chips -> to-node, glowing connector; can dim the middle box. props: from, to, boxLabel?, chips?:[{text,at?}], command?, commandAt?, lineAt?, skipMiddleAt?",
    "Timeline": "Horizontal dated events. props: events:[{label,date?}], current?",
    "Waveform": "'Voiceover' bar with moving playhead. props: label?",
    "KeywordCaption": "A spoken term typed at lower centre (sparingly). props: text",
    "Callout": "Label with a leader line to a point (1920x1080 px). props: text, x, y, toX, toY",
    "Highlight": "Box draws around a region of a screen recording, rest dimmed. props: x, y, w, h, label?",
    "SectionLabel": "Mono caps label top-left naming the current topic. props: text",
    "LowerThird": "Name or 'link in description' card bottom-left. props: kicker?, accent?, title, arrow?",
    "Credit": "Footage source tag. props: text, tag?",
    # --- media ---
    "MediaPanel": "Left media box beside a right PiP (talking-head). props: src?, caption?, rec?",
    "CardWall": "Media cards pop in around the speaker (openers). props: items:[src]",
    "Mosaic": "Wide wall of thumbnails filling in. props: items:[src], highlight?, highlightAt?",
    # --- titles / CTAs ---
    "TitleCard": "Cold-open title, word by word. props: title, kicker?, accent?",
    "ChapterCard": "Full-screen chapter title (2-2.6 s). props: title, kicker?, accent?, number?",
    "LinkBar": "Orange 'Click the link below' bar + QR. props: text?, qr?",
    "CTA": "QR card + round badge. props: badge, qr?, caption?",
    "EndCard": "End screen. props: line?, cta?",
    # --- type kit ---
    "TypeStack": "Layered word stack (heavy caps + italic serif), each word blurs in on its spoken word. props: lines:[{words:[{text, style?('bold'|'serif'|'light'|'small'|'caps'|'black'), size?, color?, at?}], align?}], x?, y?, width?",
    "StatementCard": "Full-frame line on a deep gradient, accent words coloured, word-by-word. props: text, accent?:[words], serif?:[words], kicker?",
    "ChapterDial": "Recurring chapter tracker: ring of N numbered segments, current one fills. props: total, current, labels?:[str], title?, kicker?",
    "LightLeak": "Warm film-flash transition (0.3-0.5 s). props: side?",
    "NativeText": "Plain white Instagram-style text box (hooks, 'read caption'). props: text, sub?, y?, size?",
    # --- long-form kit ---
    "UHHeadline": "Montserrat Black caps headline, words in accent turn magenta; full=true on the purple stage, false over the speaker at the top. props: lines:[str], accent?:[words], sub?, kicker?, full?, align?",
    "UHPhrase": "Small spoken phrase low-centre, optional big caps keyword under it (OIL, RARE). props: text, keyword?, keywordAt?, keywordColor?('magenta'|'violet'|'white')",
    "UHStatCards": "'RESULTS · WITH OUR CLIENTS' violet number cards sliding across. props: header?, cards:[{label, value, suffix?, sub?, at?}]",
    "UHList": "Numbered rows; the current row fills violet with a check. props: title?, accent?:[words], items:[{text, at?}], full?",
    "UHQuote": "Magenta quote mark, caps quote word by word over darkened footage, attribution. props: text, accent?, who?",
    "UHNameTag": "First appearance of a person, top-left. props: name, accent?:[words], sub?",
    "UHLessonNumber": "Chapter beat: LESSON + huge magenta number, then the chapter word. props: number, title?",
    "UHLessons": "'TOP 4 LESSONS' tilted cards, current one lifted. props: title, accent?, count, current?, kicker?",
    "UHWhip": "Motion-blur whip between two shots (0.3 s). props: dir?",
}

POSITIONS = "tl, tr, bl, br, top, bottom, center, left, right, panelTop, panelBottom"

LAYOUTS = {
    "full": "speaker fills the frame (talking straight to camera, emotional or key lines)",
    "pipRight": "speaker in a box on the right third; graphics use the left two thirds",
    "pipTop": "speaker in a box at top centre; graphics use the bottom two thirds (big points, walls, definitions)",
    "circle": "speaker in a small circle bottom-right over a full-frame screen recording",
    "hidden": "no speaker (full-screen graphics)",
}


def describe() -> str:
    lines = ["OVERLAY TYPES:"] + [f"- {k}: {v}" for k, v in OVERLAYS.items()]
    lines += [f"POSITIONS: {POSITIONS}", "SPEAKER LAYOUTS (talking-head):"] + [f"- {k}: {v}" for k, v in LAYOUTS.items()]
    return "\n".join(lines)
