export type DocPage = {
    slug: string;
    title: string;
    description: string;
    sections: {
        id: string;
        heading: string;
        body: string[];
        /** Optional bullet list rendered after the paragraphs. */
        list?: string[];
        /** Optional code blocks rendered after the list. */
        code?: { language: string; text: string }[];
    }[];
    faq?: {
        question: string;
        answer: string;
    }[];
    examples?: {
        title: string;
        summary: string;
        /** Optional link to a longer guide or prompt page. */
        href?: string;
        linkLabel?: string;
    }[];
};

export const docsPages: DocPage[] = [
    {
        slug: "",
        title: "Getting started",
        description:
            "CodePiler helps you ask AI about your code with only the files that matter. Pick the files your question is about, add the question, and copy one clean prompt into ChatGPT, Claude, Gemini or any other model.",
        sections: [
            {
                id: "what-it-is",
                heading: "What CodePiler is for",
                body: [
                    "When you ask an AI about code, the answer is only as good as the context you give it. Paste too little and the model guesses; paste the whole repository and your question gets buried in unrelated code, hits context limits, and costs more.",
                    "CodePiler is the step in between. You import a project, tick the files that are relevant to your question, write the question, and CodePiler combines it all into one prompt with every file labelled by its path. You then paste that prompt into the AI tool you already use."
                ]
            },
            {
                id: "quickstart",
                heading: "Your first prompt in two minutes",
                body: ["You don't need an account or any setup."],
                list: [
                    "Open the app and drop a project folder or .zip onto the import area. No project handy? Click “Try a sample project”.",
                    "CodePiler skips dependencies, build output and binaries, and pre-selects key files so you start from a sensible selection.",
                    "In the file tree, untick what isn't relevant and tick what is. Click a file name to read it before deciding. The token count updates as you go.",
                    "Type your question in the box under the prompt, or click Task presets and pick one such as “Find and fix bugs”.",
                    "Click “Copy prompt” and paste it into ChatGPT, Claude, Gemini or any other AI chat."
                ]
            },
            {
                id: "privacy",
                heading: "Where your code goes",
                body: [
                    "Nowhere. CodePiler has no backend. Folders and ZIP files are read by your browser, and the prompt is built on your machine. Your code only leaves your computer when you paste the prompt into an AI tool yourself.",
                    "Saved sessions, and the project you have open (with your edits, selection and tabs, so a reload brings them back), are stored in your browser's IndexedDB storage on this device. Importing another project replaces the open one, and Start over in the “restored” message removes it. Clearing site data removes everything."
                ]
            },
            {
                id: "next",
                heading: "Where to go next",
                body: [
                    "Importing a project explains what gets skipped and why. The workspace guide covers every control in the file tree and the prompt viewer. Asking good questions shows how to choose files and write prompts that get useful answers."
                ]
            }
        ]
    },
    {
        slug: "uploading",
        title: "Importing a project",
        description:
            "Import a folder or ZIP, see exactly which files CodePiler skips, and understand how the starting selection is chosen.",
        sections: [
            {
                id: "ways-to-import",
                heading: "Ways to import",
                body: [
                    "On the home page or in the empty workspace, drop a folder or a single .zip file onto the import area, or use the buttons:"
                ],
                list: [
                    "Choose folder: best for a project already on your machine. Nothing needs to be extracted.",
                    "Choose .zip: best for an archive, for example one downloaded from GitHub with Code → Download ZIP. It is unpacked in your browser.",
                    "GitHub link: paste a public repository as owner/repo or a github.com link (add /tree/<branch> for a branch other than the default, or link to a folder such as /tree/main/src to import only that folder; a link to a single file imports the whole repository). Your browser downloads the files straight from GitHub. Private repositories aren't supported this way; download them as a ZIP instead. On the home page or the empty workspace you can also just paste a github.com link, or drag one in from your browser's address bar.",
                    "Try a sample project: loads a small Express + TypeScript todo API so you can try the full workflow without your own code."
                ]
            },
            {
                id: "skipped-files",
                heading: "What gets skipped",
                body: [
                    "To keep the tree focused on source code, CodePiler leaves these out while importing. After an import, a summary shows how many files were loaded and how many were skipped."
                ],
                list: [
                    "Dependency, build and cache folders anywhere in the project: node_modules, .git, .next, dist, build, target, coverage, vendor, venv / .venv, __pycache__, .gradle, .idea, .vscode and similar. bin, out, env, tmp, temp and logs are skipped only at the top of the project, so folders such as src/bin are kept.",
                    "Binary and media files: images, video, audio, fonts, archives, PDFs, compiled files (.class, .pyc, .dll, .so, .exe, .jar) and databases, plus any other file that turns out to be binary when read.",
                    "Files that usually hold secrets: .env and .env.* (except templates such as .env.example), private keys and certificates (.pem, .key, .p12, .pfx, id_rsa…), .npmrc, .pypirc, .netrc and credentials.json, AWS credentials, Google Cloud service account keys, secrets.yml and Terraform state (.tfstate). This keeps API keys out of prompts you paste into a chatbot. If a selected file still looks like it contains a key (an AWS, GitHub, Stripe, Slack or Google key, an sk-… API key or a private key), a warning above the prompt names it.",
                    "Lockfiles such as package-lock.json, yarn.lock, pnpm-lock.yaml, Cargo.lock and poetry.lock.",
                    "Generated text: source maps (.map), minified bundles (.min.js, .min.css) and test snapshots (.snap).",
                    "Anything matched by a .gitignore file, at the project root or in any subfolder.",
                    "Any single file larger than 200 KB.",
                    "OS clutter such as .DS_Store and Thumbs.db."
                ]
            },
            {
                id: "starting-selection",
                heading: "The starting selection",
                body: [
                    "Right after import, CodePiler pre-selects key files so you aren't starting from nothing. It prefers the README, files under src/, app/ and components/, package.json and config files, then other source files. It stops at about 140 files or roughly 220,000 characters of code.",
                    "Treat this as a starting point, not a recommendation for your question. For a focused prompt, click Clear in the file tree and tick only the files you need."
                ]
            }
        ],
        faq: [
            {
                question: "A file I need is missing from the tree. Why?",
                answer: "It was probably skipped by one of the rules above: it's in a build or dependency folder, matched by a .gitignore, a binary, a lockfile, a file that usually holds secrets, or over 200 KB. Very large source files are usually generated or minified, so they rarely help in a prompt anyway."
            },
            {
                question: "Are .gitignore files in subfolders respected?",
                answer: "Yes. Each .gitignore applies to its own folder and everything below it, and a deeper one can re-include a file with a ! rule, as in git."
            },
            {
                question: "Can I work with two projects at once?",
                answer: "No. Importing a new project replaces the current one. Click Save first if you want to come back to your current selection."
            },
            {
                question: "Dropping a folder doesn't work in my browser. What can I do?",
                answer: "Use the Choose folder button instead, or zip the folder and use Choose .zip. Folder drag-and-drop support varies between browsers."
            }
        ]
    },
    {
        slug: "viewer",
        title: "Workspace guide",
        description:
            "Every control in the CodePiler workspace: the layout, the file tree, your question, system prompt, token budget, export, saved sessions and keyboard shortcuts.",
        sections: [
            {
                id: "layout",
                heading: "Layout",
                body: [
                    "On a computer the workspace has two panels: your files on the left, the editor on the right. The editor has a row of tabs. The first tab, Prompt, holds the toolbar (files, tokens, model budget, Sessions and System prompt), the format switch, the prompt preview, and at the bottom your question with the Copy button next to it. Every file you open gets a tab of its own after it. A status bar along the bottom shows the cursor position, language, word wrap and token count.",
                    "Drag the line between the panels to resize them, or double-click it to go back to the default. Collapse the file panel to a slim bar with Ctrl/⌘+B or the panel button at the left of the app bar; the bar still shows how many files are selected. Panel sizes are remembered in this browser.",
                    "On a phone the panels become two tabs at the bottom of the screen, Files and Editor. The Files tab shows how many files are selected, and opening a file switches to the Editor tab."
                ]
            },
            {
                id: "file-tree",
                heading: "Choosing files",
                body: [
                    "The left panel lists every imported file, with a token count on each file and folder so you can see what something costs before you include it. Switch between two views at the top:"
                ],
                list: [
                    "Tree: your project's folders. Tick a checkbox to include a file or a whole folder. Use the arrow buttons next to the switch to expand or collapse every folder.",
                    "By size: a flat list sorted by tokens, largest first, with a bar showing how heavy each file is. Click the File, Size or Tokens header to sort by that column. This is the quickest way to find and untick the files that bloat your prompt.",
                    "In either view, click a file name to open it in a tab. Opening a file doesn't change your selection: tick its checkbox, or use Add to prompt above the editor, to include it."
                ]
            },
            {
                id: "editor",
                heading: "Editor tabs and editing",
                body: [
                    "Files open in an editor with syntax highlighting for their language. The Prompt tab highlights each file in its own language too.",
                    "A single click opens a file in a temporary tab, shown in italics, which the next file you click replaces. Double-click the file or its tab, or start typing, to keep the tab open. Drag tabs to reorder them, middle-click to close one, or right-click a tab for more options such as Close others and Copy path.",
                    "You can edit any file. Edits go straight into the prompt and its token count, and nothing is written to your disk. An edited file shows a dot on its tab and in the file tree; Revert above the editor puts back the imported text. Your open project, edits, tabs and cursor positions are kept in this browser, so after a reload or a crash everything comes back; a message offers Start over if you'd rather begin again. If the browser can't store them, for example because storage is full, CodePiler says so and asks before you leave the page.",
                    "Ctrl/⌘+P opens Go to file: type part of a name to jump to any file in the project."
                ]
            },
            {
                id: "search-in-files",
                heading: "Search in files and commands",
                body: [
                    "Ctrl/⌘+Shift+F, or the Search tab at the top of the file panel, searches the text of every imported file, including your edits. The buttons in the box match case, match whole words only, or treat the query as a regular expression. Results are grouped by file; click one to open the file with the match selected, tick a file's box to add it to the prompt, or click Add all to prompt to add every file with a match.",
                    "In Go to file (Ctrl/⌘+P), start with > to run a command, such as Split right or Toggle minimap, with : and a number to go to a line, or with @ to jump to a function or class in the open file. Ctrl/⌘+Shift+P or F1 opens the command list directly, and Ctrl/⌘+Shift+O the list of symbols."
                ]
            },
            {
                id: "prompt-from-editor",
                heading: "Building the prompt from the editor",
                body: [
                    "Select some lines in a file, right-click and choose Add Selected Lines to Prompt to send only those lines instead of the whole file: a good way to save tokens on long files. The file's header in the prompt says which lines it holds, for example “(lines 10-50)”, the lines are marked in the editor's margin, and the file tree shows them next to the file's name. Whole file, above the code, sends the whole file again; unticking the file forgets the lines.",
                    "While text is selected, the status bar shows how many lines it covers and about how many tokens it costs.",
                    "In the Prompt tab, click a file's underlined header to open that file, or put the cursor anywhere in a file's code and press F12 to open the file at that very line. With two editor groups, the file opens in the group beside the prompt.",
                    "Click a file's name above the code, or choose Show in file tree in its tab's menu, to find it in the file tree. Turn on the target button next to the expand and collapse buttons to have the tree follow every file you open.",
                    "To copy one file on its own, right-click its tab and choose Copy file with its path; to copy some lines, select them and choose Copy Selection with Its Path. Either is laid out exactly as it would be in the prompt, in the current format."
                ]
            },
            {
                id: "split-view",
                heading: "Side-by-side editors",
                body: [
                    "The editor can show two groups of tabs side by side, for example a file on the left and the live prompt on the right, so you see your edits land in the prompt as you type.",
                    "Press Ctrl/⌘+\\, click the split button above a file, or right-click a tab and choose Split right to open the file in a second group. Drag the line between the groups to resize them.",
                    "Drag a file from the file tree onto the editor to open it there, or onto the right side of the editor to open it in a new group. Drag tabs between groups the same way. The Prompt tab can move too: drag it, or right-click it and choose Move to the side.",
                    "Alt+1 and Alt+2 move to the left and right group; the group you're in has a thin coloured line along its tabs, and Alt+W, Alt+PgDn and Go to file act on it. Closing the last tab of a group closes the group. Both groups show the same copy of a file, so an edit in one appears in the other at once. On a phone only one group is shown.",
                    "In a Markdown file, click the eye button above it or press Ctrl/⌘+Shift+V to see it rendered in the group beside it; the preview follows your edits. Scripts in the file never run, links open in a new browser tab, and images or links to other files of the project don't show, because those files exist only in this page."
                ]
            },
            {
                id: "imports",
                heading: "Add a file's imports, or the files that use it",
                body: [
                    "Right-click a file in the tree and choose Add its imports to put the project files it imports into the prompt, or Add files that use it for the files that import it. Add imports 2 levels deep also takes what those files import. Each shows how many files it adds, only files not yet in the prompt are added, and Undo in the message that follows takes them out again.",
                    "With a file open, the status bar shows how many files it imports and how many use it. Click it for the list: click a file to open it, or Add all to prompt. Imports of packages and anything else outside the project, such as react or os, are listed by name.",
                    "Imports are read in JavaScript, TypeScript, Vue, Svelte, CSS, HTML, Python, Go, Rust, C/C++, PHP and Ruby files, including tsconfig path aliases such as @/, Python packages, Go modules and packages of a monorepo. For other files the menu says their imports aren't read, but you can still add the files that use them. Imports are found by reading the import lines, not by running a compiler, so an import built at runtime, or a file that a language loads without an import (such as other files of the same Go or Java package), isn't found. Like everything else, this happens in your browser."
                ]
            },
            {
                id: "compare",
                heading: "Compare your edits, or two files",
                body: [
                    "Click Changes above an edited file, or choose Show changes in its tab's or file tree menu, to see the file as it was imported next to your edited version, with every change highlighted. You can keep editing on the right; the arrows above step through the changes, and Revert all puts back the imported text.",
                    "To compare any two files, right-click the first one in the file tree or on its tab and choose Select for compare, then right-click the second and choose Compare with followed by the first file's name. Both sides can be edited, and edits go into the prompt as usual.",
                    "In a narrow window, the two versions are shown in one column, with removed lines above the lines that replace them."
                ]
            },
            {
                id: "files",
                heading: "Add, rename and delete files",
                body: [
                    "Click the new-file button next to the Files and Search tabs, or right-click a folder and choose New file…, to add a file such as notes.md with instructions or context for the AI. Type folders in front of the name, like docs/notes.md, to put it in a folder, new or existing. A new file goes straight into the prompt and has a green dot in the file tree.",
                    "Right-click a file in the tree and choose Rename… to change its name or move it to another folder, or Delete to remove it. A deleted file can be brought back with Undo in the message that follows. These changes are kept after a reload, like your edits.",
                    "Drag files from your computer onto the editor to add them next to the open file. The same rules as an import apply: binaries, secret files such as .env and files over 200 KB are skipped. To add a whole folder, import the project again with it."
                ]
            },
            {
                id: "editor-settings",
                heading: "Editor settings, tab history and Zen mode",
                body: [
                    "The gear at the right end of the status bar sets how the file editors number lines (on, relative to the cursor, or off), where they show spaces and tabs, and how wide an indent is: as each file has it, or always 2, 4 or 8 spaces. Settings apply at once and are kept in this browser.",
                    "Alt+Shift+PgUp goes back to the tab you used before; press it again quickly to go further back. Alt+Shift+T, or Reopen closed tab in a tab's menu, reopens the last tab you closed, in its old place.",
                    "Alt+Shift+Z, or Zen mode in the command list, hides the header, the file panel and the status bar so the editor fills the window. Press it again, or click Exit Zen in the corner, to bring them back as they were."
                ]
            },
            {
                id: "take-your-changes",
                heading: "Take your changes with you",
                body: [
                    "Nothing you do in CodePiler touches the files on your disk. To use your changes elsewhere, open the download menu next to the new-file button.",
                    "Download as ZIP saves the whole project as it is now, with your edits and new files. Files that were skipped at import, such as node_modules, binaries and large files, aren't in it.",
                    "Copy as a patch, or Download as a patch, gives just your changes in the format git uses. In your copy of the project, apply it with git apply, or check it first with git apply --check."
                ]
            },
            {
                id: "filters",
                heading: "Search and filters",
                body: [
                    "Filters change which files are shown, not which are selected. Search and type apply to both views; the token range is part of the By size view."
                ],
                list: [
                    "Search: type part of a file or folder name.",
                    "Type: click one or more extension chips, such as .ts or .py, to show only those files. The number on each chip is how many files have that type. Click All to clear it.",
                    "Tokens (By size view): enter a min and/or max to show only files in that range. For example, set min to 5000 to see just the big files.",
                    "Select shown / Deselect shown: while a filter is on, these act on exactly the files you can see. For example, choose .ts and then Select shown, or set min to 5000 and then Deselect shown. With no filter they read Select all and Clear.",
                    "Reset clears every filter at once. After any bulk select or deselect, Undo appears for a few seconds in case you change your mind."
                ]
            },
            {
                id: "selected-files",
                heading: "Selected files panel",
                body: [
                    "The bar at the bottom of the panel shows how many files are selected and their total tokens. Click Show to list them, then click a file to jump to it in the prompt or × to deselect it. The list starts collapsed so the file tree gets the space."
                ]
            },
            {
                id: "instructions",
                heading: "Your question, task presets and system prompt",
                body: [
                    "Type your question in the box at the bottom of the prompt panel. It is placed after your code, where models expect it. Click Task presets above the box to start from a ready-made task instead.",
                    "The System prompt button in the toolbar opens a dialog for text placed before your code, which sets the AI's role, alongside the task presets. Both are optional and both count toward the token total.",
                    "Each box has presets you can use as-is or edit. The 12 system prompt presets cover JavaScript / TypeScript, Python, Java / Spring, Go, Rust, C++, PHP / Laravel, Ruby / Rails, Swift / iOS, Kotlin / Android, React / Next.js and a general option. The 18 task presets include Find and fix bugs, Code review, Write unit tests, Security review, Performance audit, Refactor for readability, Document the code, Generate API documentation and more.",
                    "When a preset is in use, its name shows next to the question or on the System prompt button."
                ]
            },
            {
                id: "formats",
                heading: "Output formats",
                body: [
                    "Switch the format with the tabs above the prompt. Changing format keeps your selection, question and system prompt. Tick Project tree next to the tabs to add an outline of every imported file before the code, so the AI knows the project's layout."
                ],
                list: [
                    "Text: each file starts with a “===== FILE: path =====” header. The best default for pasting into a chat.",
                    "Markdown: each file under a heading in a fenced code block. Easy to read and share.",
                    'XML: each file in a <file path="…"> element. Some models, Claude especially, follow XML-tagged context well.',
                    "JSON: an array of { path, content } objects, for scripts and tooling."
                ]
            },
            {
                id: "token-budget",
                heading: "Token count and model budget",
                body: [
                    "The token count in the toolbar shows the size of the whole prompt: system prompt, code and question. It shows “≈ …” for a moment while counting. Pick a model from the dropdown next to it and a bar shows how much of that model's context window you're using, moving from green to amber to red as you approach the limit.",
                    "Counts come from the o200k_base tokenizer used by recent OpenAI models. Other providers tokenize differently, so for Claude, Gemini and open-weight models treat the number as a close estimate."
                ]
            },
            {
                id: "export",
                heading: "Copy and download",
                body: [
                    "Copy prompt, or Ctrl/⌘+Enter, puts the full prompt on your clipboard. A message confirms it with the token count and buttons that open ChatGPT, Claude or Gemini in a new tab.",
                    "The arrow next to Copy downloads the prompt as a file in any of the four formats (Text, Markdown, XML or JSON), even one different from the preview. Use it if your browser blocks clipboard access."
                ]
            },
            {
                id: "sessions",
                heading: "Saved sessions",
                body: [
                    "In the Sessions menu, choose “Save this selection…” to store the imported project, your current selection and your instructions (system prompt, question, format, model and project-tree setting) under a name. Choose “Open a saved session…” to restore one later without importing again, or to delete old ones.",
                    "Sessions are kept in your browser's IndexedDB storage, which can hold far more than a typical project. If saving fails because storage is full or blocked, CodePiler tells you instead of failing silently.",
                    "Your question, system prompt, export format, model budget and project-tree setting are remembered in this browser separately from sessions, so they are still there after a reload or a new import."
                ]
            },
            {
                id: "tutorial",
                heading: "Guided tour",
                body: [
                    "Open the Help menu (?) in the app bar and choose “Take the tour” for a short walkthrough of the workspace."
                ]
            },
            {
                id: "shortcuts",
                heading: "Keyboard shortcuts",
                body: ["Press ? in the workspace, or use the Help menu, to see these at any time."],
                list: [
                    "Ctrl/⌘+Enter: copy the prompt, also while typing your question.",
                    "Ctrl/⌘+B: show or hide the file panel.",
                    "Ctrl/⌘+P: go to a file by name.",
                    "Alt+W (Option on a Mac): close the current tab.",
                    "Alt+PgDn / Alt+PgUp: switch to the next or previous tab.",
                    "Alt+Shift+PgUp: go back to the tab used before; press it again quickly to go further back, and Alt+Shift+PgDn to come forward again.",
                    "Alt+Shift+T: reopen the last tab you closed, where it was.",
                    "Alt+Z: turn word wrap on or off.",
                    "Alt+Shift+Z: Zen mode, which hides everything but the editor; press it again, or click Exit Zen, to come back.",
                    "Ctrl/⌘+\\: open the current file in a second editor group beside it.",
                    "Ctrl/⌘+Shift+V in a Markdown file: show it rendered in the group beside it.",
                    "Alt+1 / Alt+2: move to the left or right editor group.",
                    "F12 in the Prompt tab: open the file under the cursor at the same line.",
                    "Ctrl/⌘+Shift+F: search the text of every file.",
                    "Ctrl/⌘+Shift+P or F1: run a command.",
                    "Ctrl/⌘+Shift+O: go to a function or class in the open file.",
                    "Ctrl/⌘+F, Ctrl/⌘+H, Ctrl/⌘+G: find, replace and go to a line in the editor.",
                    "/: jump to the file search.",
                    "Esc: close a dialog."
                ]
            }
        ],
        faq: [
            {
                question: "Does the order of files in the prompt matter?",
                answer: "Files are added in the order they were imported. Most models handle any order well. What matters more is that the files are relevant and that your question comes after the code, which is where the question box puts it."
            },
            {
                question: "How much of the context window should I use?",
                answer: "Leave headroom for the answer and for follow-up questions. Even with a 1M-token model, a focused prompt of a few thousand to a few tens of thousands of tokens usually gets a sharper answer than a huge one."
            }
        ]
    },
    {
        slug: "examples",
        title: "Asking good questions",
        description:
            "How to choose the right files and write a question that gets a useful answer, with recipes for debugging, reviews, tests and learning a codebase.",
        sections: [
            {
                id: "choosing-files",
                heading: "Choosing the right files",
                body: [
                    "Start from the code your question is about and add only what the AI needs to understand it. A good selection usually includes:"
                ],
                list: [
                    "The file where the behavior lives, such as the function or component in question.",
                    "Its contracts: the types, interfaces or schema it uses.",
                    "One level of callers or callees, such as the route that calls the service.",
                    "The related test, if there is one. It shows the AI what “correct” means.",
                    "Config only when it affects the behavior, for example a build or framework setting."
                ]
            },
            {
                id: "writing-the-question",
                heading: "Writing the question",
                body: [
                    "Put your question in the Task box so it comes after the code. Be specific. Compare “Fix my todo app” with “Calling deleteTodo with an id that doesn't exist removed a different todo. Why, and how do I fix it?”. The second gets a precise answer on the first try.",
                    "For bugs, include what you did, what you expected and what actually happened, plus any error message or stack trace. For changes, say what must not change, such as the public API, the existing tests or the style of the codebase.",
                    "Presets are a good starting point. Pick one, then add a line about your specific situation."
                ]
            }
        ],
        examples: [
            {
                title: "Debug a multi-file bug",
                summary:
                    "Select the failing route, the service it calls and the shared types. Paste the error into the Task box with what you expected to happen, or start from the Find and fix bugs preset.",
                href: "/guides/debug-multi-file-bug-with-ai"
            },
            {
                title: "Review a change before you merge",
                summary:
                    "Select only the files you changed plus the interfaces they touch. Use the Code review preset and add one line on what the change is meant to do.",
                href: "/guides/ai-code-review-before-merge"
            },
            {
                title: "Write tests for existing code",
                summary:
                    "Select the module and one existing test file so the AI copies your test style and framework. Use the Write unit tests preset.",
                href: "/guides/write-unit-tests-with-ai"
            },
            {
                title: "Understand an unfamiliar codebase",
                summary:
                    "Select the README, entry points, routing and main config. Ask for an architecture walkthrough and which files to read first, then ask follow-ups with narrower selections.",
                href: "/guides/understand-unfamiliar-codebase-with-ai"
            },
            {
                title: "Security pass on auth",
                summary:
                    "Search for auth, session and middleware files and select them with any input validation code. Use the Security review preset with the system prompt for your language.",
                href: "/prompts/security-review",
                linkLabel: "See the Security review prompt"
            },
            {
                title: "Plan a refactor",
                summary:
                    "Select one feature folder and its types. Use Refactor for readability or Modularize the codebase, and ask for a step-by-step plan before asking for code.",
                href: "/prompts/refactor-for-readability",
                linkLabel: "See the Refactor for readability prompt"
            }
        ],
        faq: [
            {
                question: "Should I include every file the code depends on?",
                answer: "Usually not. Include what defines the behavior, contracts and data flow you're asking about. If the answer shows the AI is missing something, add that file and ask again."
            },
            {
                question: "Can I reuse the same selection for several questions?",
                answer: "Yes. Keep the selection, change the Task text, and copy again. Save the session if you'll come back to it on another day."
            },
            {
                question: "Which format should I use?",
                answer: "Text works well everywhere. Try XML with Claude, and Markdown if you'll also read the prompt yourself or share it."
            }
        ]
    },
    {
        slug: "cli",
        title: "CLI and library",
        description:
            "The codepiler npm package builds the same prompts as the app, from the terminal or from your own code. Point it at a folder, a zip or a GitHub repo and get one prompt on stdout.",
        sections: [
            {
                id: "quickstart",
                heading: "Your first prompt from the terminal",
                body: [
                    "You need Node 22 or later. Nothing to install: npx downloads the package the first time.",
                    "This reads every text file in src, skips dependencies, build output, binaries and secret files, follows your .gitignore, adds the Code review task, and writes the prompt to a file."
                ],
                code: [{ language: "bash", text: "npx codepiler src -t code-review > prompt.md" }]
            },
            {
                id: "everyday",
                heading: "Everyday commands",
                body: [
                    "The prompt goes to stdout and the summary to stderr, so pipes and redirects get only the prompt. Install it with npm i -g codepiler to type codepiler instead of npx codepiler."
                ],
                code: [
                    {
                        language: "bash",
                        text: [
                            "# the whole project, to the clipboard",
                            "codepiler . --copy",
                            "",
                            "# only src, without tests, as Markdown",
                            'codepiler src --exclude "**/*.test.ts" -f markdown -o prompt.md',
                            "",
                            "# lines 40 to 90 of one file, and the files it imports",
                            'codepiler src/api.ts:40-90 --deps -t "Why does this request time out?"',
                            "",
                            "# the files you changed",
                            "git diff --name-only | codepiler --stdin -t code-review",
                            "",
                            "# will it fit?",
                            "codepiler ls src --model opus"
                        ].join("\n")
                    }
                ]
            },
            {
                id: "same-as-app",
                heading: "The same prompt as the app",
                body: [
                    "The package builds prompts with the same code as the app, so the same files and settings give the same prompt. It has the same filters, the same four formats, the same 12 system prompts and 18 task presets, and the same model list for checking the token total."
                ],
                list: [
                    "-s and -t take a preset slug (codepiler presets lists them), @file for a file's contents, or text.",
                    "--deps and --dependents add the files the selection imports, or the files that import it, as “Add imports” does in the app.",
                    "--model opus or --budget 200k compares the total with a context window; --strict exits with an error when it's over or a secret was found, for CI.",
                    "--root-name starts every path with the project folder's name, as the app does."
                ]
            },
            {
                id: "library",
                heading: "From your own code",
                body: [
                    "pile() reads a folder, zip or GitHub repo in Node. pileFiles() from codepiler/core takes files you already have in memory, and runs anywhere JavaScript does, browsers included."
                ],
                code: [
                    {
                        language: "ts",
                        text: [
                            'import { pile, getPreset } from "codepiler";',
                            "",
                            "const { prompt, tokens } = await pile({",
                            '    paths: ["src"],',
                            '    exclude: ["**/*.test.ts"],',
                            '    format: "markdown",',
                            '    task: getPreset("code-review")!.prompt',
                            "});"
                        ].join("\n")
                    }
                ]
            },
            {
                id: "privacy",
                heading: "Where your code goes",
                body: [
                    "Nowhere. The package reads only what you point it at and sends nothing: no telemetry, no update checks. The one network use is reading a public GitHub repo when you pass a GitHub link.",
                    "Every option, the library's functions and the exit codes are listed on the package's npm page."
                ]
            }
        ],
        faq: [
            {
                question: "Where is the full reference?",
                answer: "On the package's npm page (npmjs.com/package/codepiler), and in codepiler --help."
            },
            {
                question: "Can it read a private GitHub repository?",
                answer: "Clone it and point codepiler at the folder. GitHub links are for public repositories; setting GITHUB_TOKEN raises GitHub's request limit."
            }
        ]
    }
];

export function getDocPage(slug?: string) {
    return docsPages.find((page) => page.slug === (slug ?? "")) ?? null;
}
