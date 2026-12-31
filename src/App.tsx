import { useEffect, useMemo, useRef, useState } from "react";

type Question = {
  id: string;
  type: "mcq" | "fill";
  prompt: string;
  options?: string[];
  answer: string;
  explanation: string;
};

type StudyFile = {
  id: string;
  name: string;
  size: number;
  kind: "PDF" | "Spreadsheet" | "Document";
  questions: Question[];
};

type Page = "home" | "materials" | "quiz" | "results";

const STORAGE_KEY = "go2geda-study-files";
const USER_KEY = "go2geda-user";
const MAX_FILES = 15;

function readFiles(): StudyFile[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(
      (file): file is StudyFile =>
        typeof file === "object" &&
        file !== null &&
        typeof file.id === "string" &&
        typeof file.name === "string" &&
        typeof file.size === "number" &&
        Array.isArray(file.questions),
    );
  } catch {
    return [];
  }
}

function questionsForFile(fileName: string, seed: string): Question[] {
  const topic = fileName.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
  return [
    {
      id: `${seed}-mcq`,
      type: "mcq",
      prompt: `Which description best fits “${topic}”?`,
      options: ["A theory", "A method", "A model", "A framework"],
      answer: "A theory",
      explanation: "This sample question is generated from the file name.",
    },
    {
      id: `${seed}-fill`,
      type: "fill",
      prompt: `In this demo, the key idea in ${topic} is _____.`,
      answer: "the core principle",
      explanation: "This sample answer is not extracted from the uploaded file.",
    },
  ];
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function App() {
  const [username, setUsername] = useState(
    () => localStorage.getItem(USER_KEY) ?? "",
  );
  const [nameInput, setNameInput] = useState(username);
  const [files, setFiles] = useState<StudyFile[]>(readFiles);
  const [page, setPage] = useState<Page>("home");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState("");
  const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
  }, [files]);

  const questions = useMemo(
    () => files.flatMap((file) => file.questions),
    [files],
  );
  const selected = files.find((file) => file.id === selectedFile) ?? null;
  const currentQuestion = quizQuestions[questionIndex];
  const score = quizQuestions.filter(
    (question) => answers[question.id] === question.answer,
  ).length;

  function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    localStorage.setItem(USER_KEY, trimmed);
    setUsername(trimmed);
  }

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(event.target.files ?? []);
    const availableSlots = Math.max(0, MAX_FILES - files.length - pendingFiles.length);
    const accepted = selectedFiles.slice(0, availableSlots);
    setPendingFiles((current) => [...current, ...accepted]);
    setNotice(
      selectedFiles.length > availableSlots
        ? `Only ${availableSlots} more file(s) fit in your ${MAX_FILES}-file folder.`
        : "",
    );
    event.target.value = "";
  }

  function saveFiles() {
    if (pendingFiles.length === 0) return;
    const newFiles = pendingFiles.map((file, index): StudyFile => {
      const id = `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 8)}`;
      const extension = file.name.split(".").pop()?.toLowerCase();
      return {
        id,
        name: file.name,
        size: file.size,
        kind: extension === "pdf" ? "PDF" : ["xls", "xlsx", "csv"].includes(extension ?? "") ? "Spreadsheet" : "Document",
        questions: questionsForFile(file.name, id),
      };
    });
    setFiles((current) => [...current, ...newFiles].slice(0, MAX_FILES));
    setPendingFiles([]);
    setNotice(`${newFiles.length} file(s) added to your learning folder.`);
  }

  function startQuiz() {
    if (questions.length === 0) {
      setNotice("Add a course file first to create practice questions.");
      setPage("materials");
      return;
    }
    setQuizQuestions(questions);
    setAnswers({});
    setQuestionIndex(0);
    setNotice("");
    setPage("quiz");
  }

  function finishQuiz() {
    setPage("results");
  }

  function speakQuestion() {
    if (!currentQuestion || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(currentQuestion.prompt));
  }

  function signOut() {
    localStorage.removeItem(USER_KEY);
    setUsername("");
    setNameInput("");
    setPage("home");
  }

  if (!username) {
    return (
      <main className="signin-screen">
        <section className="signin-card">
          <div className="brand-mark">g.</div>
          <p className="eyebrow">YOUR STUDY SPACE</p>
          <h1>Make learning<br /><em>feel lighter.</em></h1>
          <p className="muted">Keep your course materials together and turn them into quick practice.</p>
          <form onSubmit={signIn} className="signin-form">
            <label htmlFor="username">What should we call you?</label>
            <input id="username" value={nameInput} onChange={(event) => setNameInput(event.target.value)} placeholder="Your name" required />
            <button className="button button-dark" type="submit">Enter your study space <span aria-hidden="true">→</span></button>
          </form>
          <p className="fine-print">Demo sign-in only. Your name stays in this browser.</p>
        </section>
        <div className="signin-art" aria-hidden="true"><div className="sun" /><div className="art-note note-one">little steps<br />add up</div><div className="art-note note-two">✳</div><div className="art-book"><span>LEARN<br />AT YOUR<br />OWN PACE</span></div></div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage("home"); }}><span className="brand-mark small">g.</span><span>go2geda</span></a>
        <p className="nav-label">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={page === "home" ? "nav-item active" : "nav-item"} onClick={() => setPage("home")}><span>⌂</span> Overview</button>
          <button className={page === "materials" ? "nav-item active" : "nav-item"} onClick={() => setPage("materials")}><span>▤</span> Learning folder <b>{files.length}</b></button>
          <button className={page === "quiz" ? "nav-item active" : "nav-item"} onClick={startQuiz}><span>✳</span> Practice quiz</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="profile"><div className="avatar">{username.charAt(0).toUpperCase()}</div><div><strong>{username}</strong><small>Student account</small></div></div>
          <button className="signout" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar"><span className="breadcrumb">My workspace <span>/</span> {page === "home" ? "Overview" : page === "materials" ? "Learning folder" : page === "quiz" ? "Practice quiz" : "Quiz results"}</span><span className="today">A little progress goes a long way <span>✳</span></span></header>
        {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}

        {page === "home" && (
          <section className="page">
            <div className="welcome-row"><div><p className="eyebrow">YOUR LEARNING, IN ONE PLACE</p><h1>Good to see you, {username} <span>✳</span></h1><p className="muted">Pick up where you left off, or start with one small step.</p></div><div className="date-chip">{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</div></div>
            <div className="hero-card"><div className="hero-copy"><p className="eyebrow">A FRESH START</p><h2>Small steps.<br />Stronger understanding.</h2><p>Bring your course materials together and make time to practice what matters.</p><button className="button button-dark" onClick={() => setPage("materials")}>Open learning folder <span>→</span></button></div><div className="hero-illustration" aria-hidden="true"><div className="plant-pot" /><div className="paper paper-back" /><div className="paper paper-front"><i /><i /><i /><i /></div><div className="sparkle">✳</div></div></div>
            <div className="section-heading"><div><p className="eyebrow">YOUR OVERVIEW</p><h2>A good place to begin</h2></div></div>
            <div className="stat-grid"><article className="stat-card"><span className="stat-icon peach">▤</span><p>Course materials</p><strong>{files.length}<small> / {MAX_FILES}</small></strong><button onClick={() => setPage("materials")}>View folder <span>→</span></button></article><article className="stat-card"><span className="stat-icon green">✳</span><p>Practice questions</p><strong>{questions.length}</strong><button onClick={startQuiz}>Start a quick quiz <span>→</span></button></article><article className="quote-card"><span>“</span><p>Learning is not about being fast. It’s about showing up, one day at a time.</p><small>A NOTE TO YOURSELF</small></article></div>
            <div className="section-heading recent-heading"><div><p className="eyebrow">RECENT MATERIALS</p><h2>Your learning folder</h2></div><button className="text-button" onClick={() => setPage("materials")}>See all <span>→</span></button></div>
            {files.length ? <FileList files={files.slice(0, 3)} onSelect={(file) => { setSelectedFile(file.id); setPage("materials"); }} /> : <div className="empty-inline"><span>▤</span><p>Your folder is ready when you are.</p><button className="text-button" onClick={() => setPage("materials")}>Add your first material →</button></div>}
          </section>
        )}

        {page === "materials" && (
          <section className="page">
            <div className="page-title-row"><div><p className="eyebrow">KEEP IT ALL TOGETHER</p><h1>Your learning folder</h1><p className="muted">A calm little home for the materials you’re working through.</p></div><button className="button button-dark" onClick={() => inputRef.current?.click()}>＋ Add materials</button></div>
            <input ref={inputRef} className="visually-hidden" type="file" multiple onChange={chooseFiles} />
            <div className="upload-panel" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const dropped = Array.from(event.dataTransfer.files); const accepted = dropped.slice(0, Math.max(0, MAX_FILES - files.length - pendingFiles.length)); setPendingFiles((current) => [...current, ...accepted]); if (dropped.length > accepted.length) setNotice(`Only ${Math.max(0, MAX_FILES - files.length - pendingFiles.length)} more file(s) fit in your folder.`); }}>
              <span className="upload-icon">↑</span><div><strong>Drop your materials here</strong><p>PDFs, spreadsheets, and documents · {files.length} of {MAX_FILES} spots used</p></div><button className="button button-light" onClick={() => inputRef.current?.click()}>Browse files</button>
            </div>
            {pendingFiles.length > 0 && <div className="pending-box"><div><strong>{pendingFiles.length} file(s) ready to add</strong><p>{pendingFiles.map((file) => file.name).join(" · ")}</p></div><button className="button button-dark" onClick={saveFiles}>Add to folder</button></div>}
            <div className="folder-heading"><div><h2>All materials</h2><span>{files.length} / {MAX_FILES}</span></div><span className="folder-note">Your files stay on this device</span></div>
            {files.length ? <FileList files={files} onSelect={(file) => setSelectedFile(selectedFile === file.id ? null : file.id)} onDelete={(id) => { setFiles((current) => current.filter((file) => file.id !== id)); if (selectedFile === id) setSelectedFile(null); }} /> : <div className="empty-state"><span className="empty-icon">▤</span><h3>Your folder is waiting</h3><p>Add a course file to create your first practice questions.</p><button className="button button-light" onClick={() => inputRef.current?.click()}>Choose a file</button></div>}
            {selected && <div className="detail-card"><div><p className="eyebrow">QUICK REVISION</p><h2>{selected.name}</h2><p className="muted">Sample questions based on the file name. This demo does not read document contents.</p></div>{selected.questions.map((question) => <article className="revision-question" key={question.id}><span>{question.type === "mcq" ? "MULTIPLE CHOICE" : "FILL IN THE GAP"}</span><p>{question.prompt}</p>{question.options && <div className="option-chips">{question.options.map((option) => <span key={option}>{option}</span>)}</div>}<small>{question.explanation}</small></article>)}</div>}
          </section>
        )}

        {page === "quiz" && (
          <section className="page quiz-page">
            <div className="quiz-top"><button className="text-button" onClick={() => setPage("home")}>← Back to overview</button><span>QUESTION {questionIndex + 1} <i>/</i> {quizQuestions.length}</span></div>
            {currentQuestion ? <div className="quiz-card"><div className="progress-track"><div style={{ width: `${((questionIndex + 1) / quizQuestions.length) * 100}%` }} /></div><div className="quiz-label">{currentQuestion.type === "mcq" ? "A QUICK CHECK" : "FILL IN THE GAP"}<button className="voice-button" onClick={speakQuestion} title="Read the question aloud">◖))</button></div><h1>{currentQuestion.prompt}</h1>{currentQuestion.type === "mcq" ? <div className="answer-options">{currentQuestion.options?.map((option, index) => <button key={option} className={answers[currentQuestion.id] === option ? "answer-option chosen" : "answer-option"} onClick={() => setAnswers((current) => ({ ...current, [currentQuestion.id]: option }))}><span>{String.fromCharCode(65 + index)}</span>{option}</button>)}</div> : <input className="fill-answer" value={answers[currentQuestion.id] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [currentQuestion.id]: event.target.value }))} placeholder="Type your answer here" autoFocus />}
              <div className="quiz-footer"><span>{Object.keys(answers).filter((id) => quizQuestions.some((question) => question.id === id)).length} answered so far</span><div>{questionIndex > 0 && <button className="button button-light" onClick={() => setQuestionIndex((index) => index - 1)}>Previous</button>}{questionIndex < quizQuestions.length - 1 ? <button className="button button-dark" onClick={() => setQuestionIndex((index) => index + 1)}>Next question <span>→</span></button> : <button className="button button-dark" onClick={finishQuiz}>Finish quiz <span>→</span></button>}</div></div>
            </div> : <div className="empty-state"><h3>No practice questions yet</h3><p>Add course materials to build your quiz.</p><button className="button button-dark" onClick={() => setPage("materials")}>Open learning folder</button></div>}
          </section>
        )}

        {page === "results" && (
          <section className="page results-page"><div className="result-hero"><span className="result-spark">✳</span><p className="eyebrow">PRACTICE COMPLETE</p><h1>You showed up.<br /><em>That counts.</em></h1><p className="score-line">You got <strong>{score}</strong> out of <strong>{quizQuestions.length}</strong> right.</p><div className="score-meter"><div style={{ width: `${quizQuestions.length ? (score / quizQuestions.length) * 100 : 0}%` }} /></div><button className="button button-dark" onClick={startQuiz}>Try another round <span>→</span></button></div><div className="review-list"><div className="section-heading"><div><p className="eyebrow">A CHANCE TO REVIEW</p><h2>Keep growing</h2></div></div>{quizQuestions.map((question) => { const correct = answers[question.id] === question.answer; return <article className="review-item" key={question.id}><span className={correct ? "result-dot correct" : "result-dot"}>{correct ? "✓" : "↗"}</span><div><p>{question.prompt}</p><small>Your answer: {answers[question.id] || "Not answered"} · Suggested answer: {question.answer}</small><small>{question.explanation}</small></div></article>; })}</div></section>
        )}
      </main>
    </div>
  );
}

function FileList({ files, onSelect, onDelete }: { files: StudyFile[]; onSelect: (file: StudyFile) => void; onDelete?: (id: string) => void }) {
  return <div className="file-list">{files.map((file) => <article className="file-row" key={file.id}><button className="file-main" onClick={() => onSelect(file)}><span className={`file-icon ${file.kind === "PDF" ? "pdf" : file.kind === "Spreadsheet" ? "sheet" : "doc"}`}>{file.kind === "PDF" ? "P" : file.kind === "Spreadsheet" ? "X" : "D"}</span><span className="file-name"><strong>{file.name}</strong><small>{file.kind} · {formatSize(file.size)}</small></span><span className="file-question-count">{file.questions.length} questions</span></button>{onDelete && <button className="delete-button" onClick={() => onDelete(file.id)} aria-label={`Remove ${file.name}`}>×</button>}</article>)}</div>;
}

export default App;
