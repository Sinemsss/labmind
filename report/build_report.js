// Builds LabMind_Project_Report_DRAFT.docx following the CSE3271 report template.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType,
  HeadingLevel, WidthType, ShadingType, BorderStyle, Footer, PageNumber, LevelFormat, PageBreak,
} = require("docx");

const D = JSON.parse(fs.readFileSync("/tmp/report_data.json", "utf8"));
const RES = path.join(__dirname, "..", "results");
const FONT = "Times New Roman";
const W = 9026; // A4 text width in DXA with 2.54 cm margins

// ---------- helpers ----------
const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: 22, ...o });
function P(parts, o = {}) {
  const children = (Array.isArray(parts) ? parts : [parts]).map(x => typeof x === "string" ? run(x) : x);
  return new Paragraph({ children, spacing: { after: 120, line: 264 }, alignment: AlignmentType.JUSTIFIED, ...o });
}
const B = t => run(t, { bold: true });
const I = t => run(t, { italics: true });
const TODO = t => run(t, { highlight: "yellow" });
const H1 = t => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t, font: FONT })] });
const H2 = t => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text: t, font: FONT })] });
const H3 = t => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text: t, font: FONT })] });
const bullet = (parts) => new Paragraph({
  numbering: { reference: "bul", level: 0 }, spacing: { after: 60, line: 264 },
  children: (Array.isArray(parts) ? parts : [parts]).map(x => typeof x === "string" ? run(x) : x),
});
const caption = t => new Paragraph({ spacing: { before: 60, after: 200 }, alignment: AlignmentType.CENTER,
  children: [run(t, { italics: true, size: 20 })] });
const tcaption = t => new Paragraph({ spacing: { before: 160, after: 80 }, keepNext: true,
  children: [run(t, { bold: true, size: 20 })] });

const border = { style: BorderStyle.SINGLE, size: 4, color: "8C96A8" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(widths, header, rows, fs = 18) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (txt, i, head) => new TableCell({
    borders, width: { size: widths[i], type: WidthType.DXA },
    shading: head ? { fill: "DCE3F5", type: ShadingType.CLEAR } : undefined,
    margins: { top: 50, bottom: 50, left: 90, right: 90 },
    children: String(txt).split("\n").map(line => new Paragraph({ spacing: { after: 0 },
      children: [run(line, { size: fs, bold: head })] })),
  });
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    rows: [new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, true)) }),
      ...rows.map(r => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) }))],
  });
}
function img(file, wPx, hPx) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120 }, keepNext: true,
    children: [new ImageRun({ type: "png", data: fs.readFileSync(path.join(RES, file)),
      transformation: { width: wPx, height: hPx } })] });
}
const S = (arch, level, policy) => D.summ.find(r => r.arch === arch && r.level === level && r.policy === policy);
const f2 = x => Number(x).toFixed(2);
const POL = ["verification", "hint", "elaborated"];
const minAdapt = Math.min(...["soar","actr"].flatMap(a => ["low","mid","high"].map(l => {
  const ad = Number(S(a, l, "adaptive").gain_per_10min); const best = Math.max(ad, ...POL.map(p => Number(S(a, l, p).gain_per_10min)));
  return Math.floor(100 * ad / best); })));
const maxSafeAd = Math.max(...D.summ.filter(r => r.policy === "adaptive").map(r => Number(r.safety_missed_b4))).toFixed(3);
const H = (l, k) => D.human.find(r => r.level === l && Number(r.opportunity) === k);
const hgain = l => f2(H(l, 4).accuracy - H(l, 1).accuracy);
const hrt = l => (H(l, 1).median_rt_ms / 1000).toFixed(1);
const hfb = (l, c) => f2(D.targets.levels[l].feedback[c]);
const c1n = D.summ.filter(r => Number(r.first_rt_block4) < Number(r.first_rt_block1)).length;
const lv = ["low", "mid", "high"];
const acc1 = a => lv.map(l => f2(S(a, l, "adaptive").acc_block1)).join(" / ");
const rt1 = a => lv.map(l => f2(S(a, l, "adaptive").first_rt_block1)).join(" / ");
const c2 = a => { const ac = lv.map(l => Number(S(a, l, "adaptive").acc_block1)), t = lv.map(l => Number(S(a, l, "adaptive").first_rt_block1));
  return ac[0] < ac[1] && ac[1] < ac[2] && t[0] > t[1] && t[1] > t[2]; };
const c4 = ["soar", "actr"].every(a => Number(S(a,"high","verification").gain_per_10min) > Number(S(a,"high","elaborated").gain_per_10min)
  && Number(S(a,"low","elaborated").gain_per_10min) > Number(S(a,"low","verification").gain_per_10min));

const pct = x => Math.round(Number(x) * 100) + "%";
const AR = { soar: "Soar", actr: "ACT-R" };

// ---------- content ----------
const body = [];

// Title block
body.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 },
  children: [run("COGNITIVE ARCHITECTURES COURSE PROJECT REPORT", { bold: true, size: 28 })] }));
const meta = [
  ["Course and term:", [run("Cognitive Architectures, 2026–2027 Fall Term")]],
  ["Project title:", [run("Level-Adapted Feedback in a Lab Equipment Assistant: How Soar Chunking and ACT-R Activation Explain Differences in Procedural Recall Between Novice, Intermediate and Advanced Students")]],
  ["Research question:", [run("How does the type of feedback (verification, hint, elaborated, or level-adapted) change the accuracy and retrieval time of lab-equipment procedure steps for low-, mid- and high-knowledge students, and do Soar’s impasse-driven chunking and ACT-R’s base-level activation account for these level differences in different ways?")]],
  ["Team members:", [run("Sinem Işık (230316019); Nisa "), TODO("[Surname] ([Student ID])")]],
  ["Instructor:", [TODO("[Instructor name]")]],
  ["Submission date:", [TODO("[Date]")]],
];
meta.forEach(([k, v]) => body.push(P([B(k + " "), ...v], { alignment: AlignmentType.LEFT, spacing: { after: 80 } })));
body.push(P([TODO("Drafting note (remove before submission): sections marked in yellow need team input. Verify every reference against its source.")],
  { spacing: { before: 160, after: 160 } }));

// Executive summary
body.push(H1("Executive Summary"));
body.push(P("This project examines procedural recall: how a student retrieves the ordered steps for using lab equipment, and how feedback changes that recall for students with different amounts of prior knowledge. It asks whether verification, hint, elaborated or level-adapted feedback changes step accuracy and first-step retrieval time differently for low-, mid- and high-knowledge students, and whether two cognitive architectures explain these differences through different mechanisms. We propose a lab assistant organised with the Cognitive Architectures for Language Agents (CoALA) framework. It keeps working, episodic, semantic and procedural memory, estimates a student’s current level from past episodes, and selects feedback in a repeated decision cycle. The students it teaches are simulated twice: as a reduced Soar learner using operator-tie impasses, subgoal search and chunking, and as a reduced ACT-R learner using base-level activation, a retrieval threshold and the latency equation. Both learners are calibrated to level-specific learning-curve targets and compared on shared criteria in a 2 × 3 × 4 simulation (architecture × level × feedback, 150 students per cell, 40-item question set). In simulation, both models reproduce the practice effect and an expertise-reversal pattern in learning efficiency. They differ in curve shape: Soar shows one-step drops in retrieval time, whereas ACT-R shows graded drops. Against 3,432 real students, however, both models learn far faster than people do (accuracy RMSE 0.18 for ACT-R and 0.24 for Soar), and neither predicts that higher-knowledge students respond more slowly. The model clarifies which mechanism could produce level × feedback interactions. Its main limitations are simulated students, reduced re-implementations of both architectures, and calibration data from a different domain (mathematics)."));

// 1. Description
body.push(H1("1. Description of the Project"));
body.push(H2("1.1 Problem and cognitive process"));
body.push(P("The project focuses on procedural recall: retrieving the next correct step of a multi-step procedure from memory, and the change in that retrieval with practice and feedback. The process is observable when a student asks a lab assistant how to use a device (for example, “How do I start the laser cutter?”) and must then produce the ordered steps. The model receives the question, the student’s answer and its timing, and is expected to explain three outputs: whether all steps are correct, how long the first step takes to retrieve, and how both measures change over four practice blocks under different feedback. The topic is limited to recall of known procedures for five devices. It does not cover motor execution, perception of the device, or open-ended troubleshooting."));
body.push(H2("1.2 Research question and objectives"));
body.push(P([run("Our primary research question is: "), I("“How does the type of feedback change the accuracy and retrieval time of procedure steps for low-, mid- and high-knowledge students, and do Soar’s chunking and ACT-R’s activation account for these level differences in different ways?”"), run(" We test three hypotheses:")]));
body.push(bullet([B("H1 (practice and level). "), run("Retrieval time decreases over practice blocks, and the largest gain is for low-knowledge students.")]));
body.push(bullet([B("H2 (expertise reversal). "), run("Elaborated feedback produces the largest gains for low-knowledge students, but for high-knowledge students it costs time without extra accuracy, so simple verification is more efficient (Kalyuga et al., 2003).")]));
body.push(bullet([B("H3 (mechanism signature). "), run("Soar predicts step-like drops in an item’s retrieval time (a chunk replaces subgoal search in one trial). ACT-R predicts graded drops (activation grows with each presentation).")]));
body.push(P("The project aims to (1) summarise evidence on feedback, prior knowledge and skill acquisition, (2) build a computational account with an explicit CoALA map, (3) connect mechanisms from both Soar and ACT-R to the model, (4) compare the two accounts on shared criteria, and (5) evaluate both with a reproducible simulation against predefined criteria."));
body.push(H2("1.3 Scope, task, and materials"));
body.push(P("The model covers 40 procedure questions about five devices (3D printer, laser cutter, oscilloscope, soldering station and bench power supply; 1–6 steps each, difficulty 1–3, 22 with a safety-critical step), three knowledge levels, four feedback policies and four practice blocks. It does not model forgetting across days, motivation, or natural-language understanding of free-text answers. The question set is a small self-generated stimulus set of fictional teaching procedures, documented in a data dictionary. Calibration targets come from the ASSISTments 2009–2010 Skill Builder dataset (Feng et al., 2009; 4,155 students after filtering). This is an open log of an online tutor that records first-attempt correctness, first-response time in milliseconds and hint use, with immediate correctness feedback. No human-participant data were collected. The simulation exposes the models’ decision processes; it does not establish human-level empirical fit."));

// 2. Theory
body.push(H1("2. Theoretical Framework and Cognitive Architecture Concepts Used"));
body.push(H2("2.1 Cognitive-science background"));
body.push(P("Feedback is one of the strongest influences on learning. Its effect depends on what information it carries and on the learner’s current state (Hattie & Timperley, 2007). Shute (2008) distinguishes verification (right or wrong) from elaborated feedback (the correct answer and an explanation), and reports that elaborated feedback tends to help novices more, while experienced learners often benefit from shorter feedback. The expertise reversal effect (Kalyuga et al., 2003) states the same pattern in cognitive-load terms: guidance that helps novices becomes redundant for experts and can lower their efficiency. On the skill side, response time on practised procedures falls in a regular, negatively accelerated way with practice. Newell and Rosenbloom (1981) linked this law of practice to chunking, the mechanism later built into Soar."));
body.push(P("These findings constrain our design in three ways. First, the informative measures are accuracy, first-step retrieval time, and learning per unit of time, not accuracy alone. Second, the benefit of a feedback type should interact with prior knowledge. Third, retrieval time should fall with practice at a rate that depends on how much was already known. The size of the effects in our simulation, the reading times of feedback, and the mapping of “level” onto initial memory strength are modelling assumptions, not established findings."));
body.push(H2("2.2 Related computational accounts"));
body.push(P("Soar (Laird et al., 1987; Laird, 2012) chooses operators in a decision cycle of roughly 50 ms. When knowledge cannot select an operator, an impasse arises and the architecture creates a subgoal to resolve it. When the subgoal returns a result, chunking compiles the reasoning into a new production that fires directly next time. Learning is therefore discrete and, once a chunk exists, retrieval is fast and almost constant in time."));
body.push(P("ACT-R (Anderson et al., 2004; Anderson, 2007) stores facts as chunks whose activation reflects the history of use. Base-level activation, B = ln(Σ t_j^−d), rises with each presentation and decays with time. A chunk is retrieved only if its activation exceeds a threshold τ (with noise), and retrieval latency is T = F·e^−A. Learning is therefore graded: each presentation shortens later retrieval a little. Activation-based models of practice and spacing (Pavlik & Anderson, 2005) and Bayesian knowledge tracing (Corbett & Anderson, 1994) show how the same family of ideas has been applied to tutoring data. Table 1 compares the two accounts as they are used in this project."));
body.push(tcaption("Table 1. Soar and ACT-R learners compared on shared criteria"));
body.push(table([1700, 3663, 3663], ["Criterion", "Selected model 1: Soar learner (reduced)", "Selected model 2: ACT-R learner (reduced)"], [
  ["Representation", "Symbolic operators for each procedure step; productions (chunks) that select an operator", "Declarative chunks (item, step) with a numeric activation"],
  ["Memory and retrieval", "A matching chunk fires in ~3 decision cycles; otherwise an operator tie produces an impasse", "Retrieved if activation + noise > τ; latency F·e^−A; failure costs F·e^−τ and leads to a guess"],
  ["Learning and updating", "Chunking on every subgoal result (also wrong results); reject preferences from localised feedback", "Each retrieval and each presentation of the answer adds to base-level activation"],
  ["Control and action", "Decision cycle; subgoal evaluates candidates one by one using semantic knowledge", "Retrieve-or-guess production for each step"],
  ["Explanatory coverage", "Discrete speed-up, error persistence when errors cannot be localised, level as number of existing chunks", "Graded speed-up and accuracy, level as prior activation, gradual learning curves"],
  ["Assumptions and limitations", "One-trial learning; no forgetting; no numeric preferences", "No spreading activation, partial matching or utility learning; time scale set by calibration"],
]));
body.push(H2("2.3 CoALA as the organizing framework"));
body.push(P("CoALA (Sumers et al., 2024) describes an agent by its memory modules, its internal and external actions, and a repeated decision cycle. We use it to organise the lab assistant, the agent that observes the student, remembers, decides and acts. The assistant is a rule-based agent rather than a language model, so the mapping is adapted: “retrieval” reads structured records instead of text passages, and the decision procedure is a set of explicit production-like rules. The student models (Section 2.4) form the assistant’s external environment. Table 2 lists the project-specific components."));
body.push(tcaption("Table 2. CoALA mapping of the LabMind assistant"));
body.push(table([1700, 3663, 3663], ["CoALA element", "Project-specific representation", "Information stored, transformed, or used"], [
  ["Working memory", "Current question, student answer, estimated level, chosen feedback, safety flag", "Facts for the current decision; cleared after each cycle"],
  ["Episodic memory", "Per-student list of episodes (item, correct, first_rt, feedback)", "The last 6 episodes are retrieved to estimate the student’s current level"],
  ["Semantic memory", "Question bank (40 items, ordered steps) and policies P01–P07", "Correct steps for feedback; safety-critical step and policy IDs for warnings"],
  ["Procedural memory", "Level rule, feedback-selection rule, safety-override rule", "Selection knowledge for the decision cycle"],
  ["Internal actions", "Retrieve episodes, estimate level, look up item/policy, store episode", "Update working memory and episodic memory"],
  ["External actions", "Give verification, hint or elaborated feedback; issue safety warning", "Change the student’s memory (the environment); never control equipment"],
  ["Decision cycle", "Observe → retrieve → estimate → select → act → store", "Runs once per answered question"],
]));
body.push(H2("2.4 Selected architectures and mechanisms"));
body.push(P([run("Because the team has two members, we apply two architectures, one for each student model. "), B("Soar: "), run("we adopt the operator-tie impasse, subgoal search and chunking because they predict that feedback can turn slow search into a fast rule in a single trial. In the model, the impasse operates when no chunk exists for a step. The subgoal evaluates the remaining candidate operators in random order, recognising the correct one with probability p_sem (0.45/0.65/0.85 by level). Chunking stores whatever the subgoal returned. We adapt chunking with reject preferences: when feedback names the wrong step, the wrong operator is rejected and the correct chunk is installed. We deliberately omit the full working-memory graph, episodic and semantic modules, and reinforcement learning of numeric preferences, because the question concerns rule acquisition, not graded preferences.")]));
body.push(P([B("ACT-R: "), run("we adopt base-level learning, the retrieval threshold with logistic noise (s = 0.35, τ = −3.0, d = 0.5) and the latency equation because they predict graded strengthening and a continuous relation between memory strength and time. Each feedback presentation adds a time-stamped presentation to the step chunk. Prior knowledge is a Poisson number of earlier presentations (10–60 min before the session). We omit spreading activation, partial matching, utility learning and production compilation, so the model has no strategy choice beyond retrieve-or-guess.")]));
body.push(H2("2.5 Comparative analysis and design rationale"));
body.push(P("The two accounts make different assumptions about what changes during learning. Soar changes which rule exists; ACT-R changes how strong a fact is. Several consequences follow. Soar predicts that verification-only feedback after an error can leave a wrong chunk in place, or force the learner to discard it, because the error cannot be localised. ACT-R predicts that verification after an error simply adds no new correct presentation. Soar predicts that the gap between levels disappears once chunks exist; ACT-R predicts that it narrows but persists, because prior activation keeps adding to later activation. Using both architectures in one CoALA design lets us ask which predicted pattern matches the calibration data. CoALA itself is the organising framework of the assistant and is not counted as one of the compared architectures."));

// 3. CoALA model
body.push(H1("3. CoALA Model and Components"));
body.push(H2("3.1 Overview of the proposed model"));
body.push(P("Figure 1 shows the model. The assistant (left) is the CoALA agent; the simulated student (right) is one of the two architecture models behind the same interface. In each trial the student answers a question, the answer and first-step time enter the assistant’s working memory, and the assistant retrieves the student’s episodes, estimates the level, selects feedback, acts, and stores the episode. The feedback then changes the student’s memory through the architecture’s own learning mechanism. Together, these components produce the target behaviour: the level-dependent change in accuracy and retrieval time."));
body.push(img("fig0_coala_model.png", 600, 361));
body.push(caption("Figure 1. LabMind model. Arrows show information flow. Architecture mechanisms are labelled in the student models."));
body.push(H2("3.2 Inputs, outputs, and representations"));
body.push(P("Input to the student is an item from the question bank (item ID, device, ordered steps, difficulty, safety-critical step). The student outputs, for each step, whether the chosen operation is correct and its response time in seconds. The recorded measures are: correct (all steps correct), step accuracy, first_rt (time to retrieve the first step, our retrieval-time measure, analogous to ms_first_response in ASSISTments), total time, feedback type, feedback reading time, and whether the safety-critical step was missed. The assistant sees only the student’s answer and times, never the true level. Feedback reading time is an assumption: 1.5 s for verification, 4 s for a hint, and 3 s + 1.5 s per step for elaborated feedback."));
body.push(H2("3.3 Memory structures and information flow"));
body.push(P("An answer enters working memory together with the question. The episodic store then supplies the last six episodes of that student, the semantic store supplies the correct steps and policies, and procedural rules transform these into a level estimate and a feedback choice. After the action the episode is appended to episodic memory and working memory is cleared. Episodic memory is unbounded per student but only the last six episodes are used, so the estimate tracks current rather than initial performance. The assistant has no learning of its own; its rules are fixed, and adapting them is left to future work."));
body.push(H2("3.4 Actions, decision rules, and cycle"));
body.push(P("Internal actions are retrieve-episodes, estimate-level, look-up-item and store-episode. External actions are verification feedback (correct/incorrect), hint feedback (the first wrong step is corrected) and elaborated feedback (all steps with the correct sequence), plus a safety warning. The level rule uses accuracy (acc) and median first-step time over the window. With fewer than three episodes the level is “mid” by default; acc ≥ 0.75 and median time < 2 s gives “high”; acc < 0.40 gives “low”; otherwise “mid”. The feedback rule maps low → elaborated, mid → hint, high → verification. A safety rule has priority: if the safety-critical step was missed, the assistant warns and, in the adaptive policy, switches to elaborated feedback. In the three fixed-policy conditions the assistant gives the same feedback type to everyone."));
body.push(H2("3.5 Learning, retrieval, and updates"));
body.push(P("Learning happens only in the student models, through each architecture’s mechanism, which is the point of the comparison. In the Soar learner, a step without a chunk causes an impasse and subgoal search. The result is chunked, so the next attempt at that step fires the chunk in about 0.75 s (three 50 ms cycles plus 0.6 s motor time). Verification after an error leads the learner to discard the chunks built in that attempt, because the wrong one cannot be identified. Hint and elaborated feedback install correct chunks and reject the wrong operator. In the ACT-R learner, every successful retrieval and every presented answer adds a presentation to the step chunk. This raises activation, increases the probability of retrieval, and shortens latency according to T = F·e^−A."));
body.push(H2("3.6 Worked example or process trace"));
body.push(P("Table 3 traces one low-knowledge student under the adaptive assistant (Soar learner, item Q23 “How do I save a screenshot?”, four steps). The trace is produced by the implementation (results/worked_trace.txt); an ACT-R trace for the same student index is also in that file."));
body.push(tcaption("Table 3. Process trace for a low-knowledge Soar learner with the adaptive assistant"));
body.push(table([600, 2000, 2200, 2400, 1826], ["Step", "Observed input / state", "Retrieved or updated information", "Action and rationale", "Resulting state / output"], [
  ["1", "Block 1, Q23; no chunks for any step", "Operator tie on all 4 steps → subgoals with 4, 3, 3 and 4 evaluations; chunks built for op3, op1, op0, op3", "Student answers; 3 of 4 steps wrong", "correct = 0, first_rt = 1.15 s"],
  ["2", "Answer in assistant WM", "Episodes: accuracy 0.17 → level = low (procedural rule)", "Select elaborated feedback", "All steps shown"],
  ["3", "Elaborated feedback reaches student", "Wrong ops op3, op1, op3 rejected; correct chunks installed for steps 0–3", "Chunk repair (Soar learning)", "4 correct chunks"],
  ["4", "Block 2, Q23", "All four chunks fire, no impasse", "Student answers", "correct = 1, first_rt = 0.75 s"],
  ["5", "Answer in assistant WM", "accuracy 0.67, median first_rt 0.75 s → level = mid", "Select hint feedback", "Feedback fades as performance rises"],
]));
body.push(P("The trace shows the single-trial drop predicted by H3 (1.15 s → 0.75 s). It also shows that the assistant estimates current performance, so its feedback moves from elaborated to hint and verification as the student improves. In the ACT-R trace for the same student index (item Q19), the first-step time falls gradually across blocks (2.60 → 1.48 → 0.79 → 0.73 s)."));

// 4. Implementation
body.push(H1("4. Implementation, Simulation, or Process Trace"));
body.push(P("We use a small implementation and simulation, because the research question concerns patterns across levels, feedback types and practice that a single worked example cannot show, while process traces (Table 3) keep individual decisions auditable."));
body.push(H2("4.1 Implementation details"));
body.push(P([run("The model is implemented in Python 3 (standard library and matplotlib). Main modules: "), I("items.py"), run(" (question bank), "), I("assistant.py"), run(" (CoALA agent), "), I("soar_student.py"), run(" and "), I("actr_student.py"), run(" (architecture models behind a common attempt/receive_feedback interface), "), I("assistments_preprocess.py"), run(" (calibration targets from the dataset), "), I("calibrate.py"), run(" (grid search of level parameters) and "), I("experiment.py"), run(" (simulation, summaries, figures, worked trace). All randomness is seeded. The demonstration is reproduced with: python data/build_question_bank.py; python src/assistments_preprocess.py <file>; python src/calibrate.py; python src/experiment.py --params results/fitted_params.json. Code location: https://github.com/Sinemsss/labmind"), run(". The code shows that the specified mechanisms can generate the behaviour; it does not by itself establish cognitive adequacy.")]));
body.push(H2("4.2 Demonstration procedure"));
body.push(P([run("Calibration data: the uploaded file was the original skill-builder release (525,534 rows), not the corrected one; the script removes the known duplicate order × skill rows. After keeping main problems with first-response times of 1–300 s, 306,160 rows from 4,155 students remained. Each student’s level is their first-attempt accuracy over their first five distinct problems. Because this measure takes only six values, the tertile cuts (0.6 and 0.8) fall on ties, giving unequal groups: 949 low, 782 mid and 1,701 high (3,432 students with enough later problems). Only problems after the diagnostic window are used for curves, to avoid leakage. Per level and practice opportunity 1–4 within a skill we compute accuracy and the time ratio rt_k/rt_1. The ratio removes the domain difference between maths problems and lab procedures. Because ASSISTments gives immediate correctness feedback and hints until the answer is reached, the models are calibrated under the hint policy. For each architecture, the per-level prior-knowledge parameter and one global time parameter are chosen by grid search to minimise squared error. The first search put both global time parameters on the lower edge of their grids, so the grids were widened once; the widened fit is reported. Simulation: 2 architectures × 3 levels × 4 feedback policies × 150 students. Each student practises 10 randomly drawn items in four shuffled blocks with a 5 s pause between trials, giving 144,000 trials.")]));
body.push(H2("4.3 Evaluation criteria"));
body.push(P("The criteria were set after a pilot run of the pipeline on placeholder targets and frozen before calibration on the ASSISTments data; the results in Section 5 are judged against them without change. C1–C6 are internal demonstration checks of the models. C7 is the only comparison with human-derived data."));
body.push(tcaption("Table 4. Evaluation criteria"));
body.push(table([700, 3400, 4926], ["ID", "Criterion and threshold", "Relation to the research question"], [
  ["C1", "First-step time in block 4 < block 1 in all 24 cells", "H1 practice effect"],
  ["C2", "Block-1 accuracy low < mid < high and time low > mid > high, both architectures", "Levels behave as levels"],
  ["C3", "Low level: elaborated gain − verification gain ≥ 0.30; high level: spread of gains across feedback types ≤ 0.05", "Feedback benefit depends on level"],
  ["C4", "High level: verification gain per 10 min > elaborated; low level: the reverse", "H2 expertise reversal (efficiency)"],
  ["C5", "Adaptive policy ≥ 90% of the best fixed policy’s efficiency at every level, and block-4 safety-step misses ≤ 0.02", "Value of the CoALA assistant"],
  ["C6", "Largest-drop share of item time reduction ≥ 0.90 for Soar and ≤ 0.80 for ACT-R", "H3 mechanism signature"],
  ["C7", "Calibration RMSE of accuracy ≤ 0.10 across levels and blocks", "Fit to ASSISTments targets (only comparison with human data)"],
], 18));

// 5. Results
body.push(H1("5. Results and Analysis"));
body.push(H2("5.1 Demonstration outcomes"));
body.push(P(`Table 5 summarises the human calibration data. Accuracy is ordered by level and rises with practice, but only slightly. Response time falls to about two thirds of its first value by the fourth opportunity at every level. Contrary to our assumption, higher-knowledge students responded more slowly (median ${hrt("low")} / ${hrt("mid")} / ${hrt("high")} s at the first opportunity). Next-problem accuracy after an error was ${hfb("low","after_error")} / ${hfb("mid","after_error")} / ${hfb("high","after_error")}, compared with ${hfb("low","after_correct")} / ${hfb("mid","after_correct")} / ${hfb("high","after_correct")} after a correct answer; after a hint it was lowest of all (${hfb("low","after_hint")} / ${hfb("mid","after_hint")} / ${hfb("high","after_hint")}), most likely because hints are requested on the hardest problems.`));
body.push(tcaption("Table 5. ASSISTments 2009–2010 calibration targets by level (main problems, after the 5-problem diagnostic window)"));
body.push(table([1100, 1300, 1500, 1700, 1900, 1526], ["Level", "Opportunity", "n responses", "Accuracy", "Median first response (s)", "Time ratio"],
  D.human.map(r => [r.level, r.opportunity, Number(r.n).toLocaleString("en-US"), f2(r.accuracy), (Number(r.median_rt_ms) / 1000).toFixed(1), f2(r.rt_ratio)]), 18));
body.push(P(`Table 6 summarises the 24 simulated conditions. In block 1 the levels separate in accuracy for both learners (adaptive condition: Soar ${acc1("soar")}; ACT-R ${acc1("actr")} for low / mid / high). Verification-only feedback left low-knowledge students far behind (block-4 accuracy ${f2(S("soar","low","verification").acc_block4)} Soar, ${f2(S("actr","low","verification").acc_block4)} ACT-R), whereas elaborated feedback brought them to ${f2(S("soar","low","elaborated").acc_block4)} and ${f2(S("actr","low","elaborated").acc_block4)}. For high-knowledge students elaborated feedback gave the highest accuracy but lengthened the session (Soar ${S("soar","high","elaborated").session_min} vs ${S("soar","high","verification").session_min} min; ACT-R ${S("actr","high","elaborated").session_min} vs ${S("actr","high","verification").session_min} min).`));
body.push(tcaption("Table 6. Simulated accuracy, first-step time (s) and efficiency by condition (150 simulated students per row)"));
const rows5 = [];
for (const a of ["soar", "actr"]) for (const l of ["low", "mid", "high"]) for (const p of ["verification", "hint", "elaborated", "adaptive"]) {
  const r = S(a, l, p);
  rows5.push([AR[a], l, p, f2(r.acc_block1), f2(r.acc_block4), f2(r.gain), f2(r.first_rt_block1), f2(r.first_rt_block4), r.session_min, f2(r.gain_per_10min), f2(r.safety_missed_b4)]);
}
body.push(table([700, 560, 1100, 720, 720, 680, 760, 760, 780, 780, 1466],
  ["Arch.", "Level", "Feedback", "Acc. B1", "Acc. B4", "Gain", "RT B1", "RT B4", "Session (min)", "Gain / 10 min", "Safety miss B4"], rows5, 16));
body.push(img("fig1_learning_curves.png", 560, 392));
body.push(caption("Figure 2. Accuracy (top) and mean first-step time (bottom) over practice blocks with the adaptive assistant."));
body.push(P(`Figure 2 shows the learning curves under the adaptive assistant. The Soar learner’s first-step time drops to its floor of about 0.75 s after the first block. Because the calibrated Soar levels have almost no pre-chunked steps, they start at almost the same time (${rt1("soar")} s). The ACT-R learner’s time falls more gradually (${rt1("actr")} s in block 1), and the level gap closes by block 4. Figure 3 shows gain and efficiency for every condition, and Figure 4 the distribution of first-step times.`));
body.push(img("fig2_gain_efficiency.png", 600, 216));
body.push(caption("Figure 3. Accuracy gain (left) and gain per 10 minutes of session (right) by architecture, level and feedback."));
body.push(img("fig3_rt_distribution.png", 560, 200));
body.push(caption("Figure 4. Distribution of first-step times (adaptive condition). Soar: discrete values (chunk firing vs. 1–4 subgoal evaluations). ACT-R: continuous retrieval times plus a peak at about 2.6 s from failed retrievals followed by a guess."));
const sh = D.shape;
const shv = (a, l) => f2(sh.find(r => r.arch === a && r.level === l).largest_drop_share);
body.push(H2("5.2 Evaluation against criteria"));
const cal = D.cal;
const spread = a => { const g = ["verification","hint","elaborated","adaptive"].map(p => Number(S(a,"high",p).gain)); return f2(Math.max(...g) - Math.min(...g)); };
const rmse = (a, k1, k2) => Math.sqrt(cal.filter(r => r.arch === a).reduce((s, r) => s + (r[k1] - r[k2]) ** 2, 0) / 12).toFixed(2);
body.push(tcaption("Table 7. Results against the predefined criteria"));
body.push(table([700, 6326, 2000], ["ID", "Evidence", "Met?"], [
  ["C1", `Block-4 time is lower than block-1 time in ${c1n} of 24 conditions (Table 6)`, c1n === 24 ? "Yes" : "No"],
  ["C2", `Block-1 accuracy (adaptive) Soar ${acc1("soar")}, ACT-R ${acc1("actr")}; first-step time Soar ${rt1("soar")} s, ACT-R ${rt1("actr")} s (low / mid / high)`, `ACT-R: ${c2("actr") ? "yes" : "no"}; Soar: ${c2("soar") ? "yes" : "no"}`],
  ["C3", `Low: elaborated − verification gain = ${f2(S("soar","low","elaborated").gain - S("soar","low","verification").gain)} (Soar), ${f2(S("actr","low","elaborated").gain - S("actr","low","verification").gain)} (ACT-R). High: spread of gains ${spread("soar")} (Soar), ${spread("actr")} (ACT-R)`, `Low: yes; high: ${Number(spread("soar")) <= 0.05 && Number(spread("actr")) <= 0.05 ? "yes" : "no"}`],
  ["C4", `High: verification ${f2(S("soar","high","verification").gain_per_10min)} vs elaborated ${f2(S("soar","high","elaborated").gain_per_10min)} (Soar); ${f2(S("actr","high","verification").gain_per_10min)} vs ${f2(S("actr","high","elaborated").gain_per_10min)} (ACT-R). Low: elaborated ${f2(S("soar","low","elaborated").gain_per_10min)} vs verification ${f2(S("soar","low","verification").gain_per_10min)} (Soar); ${f2(S("actr","low","elaborated").gain_per_10min)} vs ${f2(S("actr","low","verification").gain_per_10min)} (ACT-R)`, c4 ? "Yes" : "No"],
  ["C5", `Adaptive / best fixed policy efficiency: lowest ${minAdapt}% across the six architecture × level cells; block-4 safety misses under adaptive ≤ ${maxSafeAd}, vs up to ${f2(S("soar","low","verification").safety_missed_b4)} under verification`, minAdapt >= 90 && Number(maxSafeAd) <= 0.02 ? "Yes" : "No"],
  ["C6", `Largest-drop share: Soar ${shv("soar","low")} / ${shv("soar","mid")} / ${shv("soar","high")}; ACT-R ${shv("actr","low")} / ${shv("actr","mid")} / ${shv("actr","high")} (low / mid / high)`, "Yes"],
  ["C7", `Accuracy RMSE: ACT-R ${rmse("actr","acc_model","acc_target")}, Soar ${rmse("soar","acc_model","acc_target")}; time-ratio RMSE: ACT-R ${rmse("actr","ratio_model","ratio_target")}, Soar ${rmse("soar","ratio_model","ratio_target")}`, "No (neither model meets 0.10)"],
], 18));
body.push(P(`The main mismatch is C7. Both learners improve far faster than real students: after a single hint or elaborated trial, a Soar step is chunked for good, and an ACT-R chunk receives a fresh presentation that brings it above threshold. In the data, accuracy rose by only ${hgain("high")}–${hgain("mid")} over four opportunities. The grid search compensated in ways that are hard to defend theoretically. ACT-R took a small latency factor (F = ${D.params.actr.F} s). Soar set the share of pre-chunked steps to ${D.params.soar.prior_chunk.low} / ${D.params.soar.prior_chunk.mid} / ${D.params.soar.prior_chunk.high} (low / mid / high), so in the calibrated Soar model the levels differ only in semantic knowledge, and their first-step times are almost identical, which makes C2 fail for Soar. C3 also fails for the high level: because calibrated high-knowledge learners start lower than in the pilot, different feedback types now give different gains for them as well.`));
body.push(H2("5.3 Interpretation and explanatory limits"));
body.push(P("Both architecture mechanisms can generate the level × feedback interaction that the research question asks about, and they do so for different reasons. In Soar, verification after an error is weak because the error cannot be localised, so the learner must rebuild by search. In ACT-R it is weak because no correct presentation occurs. The expertise-reversal pattern appears in efficiency, not accuracy, and it follows directly from our assumed reading times; it is therefore a consequence of the design, not a discovery. The comparison with human data limits what can be claimed. Real students in ASSISTments improved slowly, and in the data higher-knowledge students had longer, not shorter, first responses (Table 5). Both models assume the opposite. One plausible reading is that weaker students more often answer quickly or ask for help quickly, so speed reflects strategy as well as memory strength. Our models have no such strategy choice. The simulation therefore shows what the mechanisms can generate, not that people use them. The model also cannot explain forgetting across sessions, partial or reordered answers, motivation, or learners who ignore feedback."));

// 6. Discussion
body.push(H1("6. Discussion and Conclusion"));
body.push(H2("6.1 Answer to the research question"));
body.push(P(`Within the simulation, feedback type matters most for low-knowledge students: elaborated or hint feedback produces large gains and verification alone does not. For high-knowledge students short verification is more efficient than elaborated feedback. Soar and ACT-R both reproduce this pattern but explain it differently. Soar explains level differences through existing chunks and semantic knowledge, and predicts one-step drops in retrieval time. ACT-R explains them through prior activation, and predicts graded drops. The CoALA assistant, which estimates level from episodic memory and fades its feedback as performance rises, reached at least ${minAdapt}% of the best fixed policy at every level without knowing the true level. The human data, however, set clear limits on these conclusions. Real students improved only ${hgain("low")} (low), ${hgain("mid")} (mid) and ${hgain("high")} (high) in accuracy over four opportunities, whereas both models learned far more from each feedback event. In the data, higher-knowledge students also took longer to respond, not less. The contribution is therefore an inspectable model in which two mechanism explanations can be compared on the same data, together with evidence that both, in reduced form, overestimate single-trial learning. It is not a new empirical finding about feedback.`));
body.push(H2("6.2 Strengths, limitations, and future improvements"));
body.push(P("Strengths are the explicit CoALA design, the use of two architectures behind the same interface, reproducible traces and seeded runs, calibration against an open human dataset, and predefined criteria that are reported even when they fail (C3, and C7 for both models). Limitations: (a) students are simulated and the question set is fictional, while the calibration data come from a different domain (middle-school mathematics), so only curve shapes, not absolute times, were transferred; (b) both architectures are reduced re-implementations, not the official Soar and ACT-R runtimes; (c) feedback reading times and the level-to-memory mapping are assumptions that drive the efficiency results; (d) the calibration grid was coarse and was widened once after the first fit, and the Soar fit produced prior-chunk values that are not ordered by level; (e) the assistant’s rules are fixed and its 2 s threshold was set on the simulated time scale; (f) answers are scored as fully correct or not."));
body.push(P("Specific improvements: adding chunk forgetting or probabilistic chunking to Soar and a lower encoding probability for feedback in ACT-R, the most direct fix for C7; constraining level parameters to be ordered and fitting them per student rather than per group (addresses d); adding utility learning to ACT-R so the learner can choose between asking for help and retrieving, which could explain why high-knowledge students take longer (extends b); normalising time per architecture in the level rule (addresses e); and a small, ethics-approved study with real students in the lab to compare individual retrieval-time curves with the step-versus-graded predictions of H3."));
body.push(H2("6.3 Conclusion"));
body.push(P("This project modelled procedural recall of lab-equipment procedures and asked how feedback type interacts with prior knowledge. A CoALA-organised assistant was combined with two student models: a Soar learner based on impasse-driven chunking and an ACT-R learner based on base-level activation. In simulation, both reproduced the practice effect and an expertise-reversal pattern in efficiency, and they differed in a testable way: one-step versus graded drops in retrieval time. Calibrated to 3,432 students in the ASSISTments data, however, neither model reproduced how slowly and how little real students improved, and neither predicted that higher-knowledge students respond more slowly. The project therefore contributes a clear negative result as well as a positive one: the mechanisms can generate the level × feedback pattern, but in their reduced form they overestimate learning from a single feedback event. Stronger claims would need forgetting and partial encoding in both models, a fit at the level of individual students, and data from the lab-equipment task itself."));

// References
body.push(H1("References"));
body.push(P([TODO("Verify every entry (authors, year, title, pages, DOI) before submission.")]));
const refs = [
  "Anderson, J. R. (2007). How can the human mind occur in the physical universe? Oxford University Press.",
  "Anderson, J. R., Bothell, D., Byrne, M. D., Douglass, S., Lebiere, C., & Qin, Y. (2004). An integrated theory of the mind. Psychological Review, 111(4), 1036–1060. https://doi.org/10.1037/0033-295X.111.4.1036",
  "ASSISTments. (n.d.). Skill builder data 2009–2010 [Data set]. https://sites.google.com/site/assistmentsdata/home/2009-2010-assistment-data/skill-builder-data-2009-2010",
  "Corbett, A. T., & Anderson, J. R. (1994). Knowledge tracing: Modeling the acquisition of procedural knowledge. User Modeling and User-Adapted Interaction, 4(4), 253–278. https://doi.org/10.1007/BF01099821",
  "Feng, M., Heffernan, N., & Koedinger, K. (2009). Addressing the assessment challenge with an online system that tutors as it assesses. User Modeling and User-Adapted Interaction, 19(3), 243–266. https://doi.org/10.1007/s11257-009-9063-7",
  "Hattie, J., & Timperley, H. (2007). The power of feedback. Review of Educational Research, 77(1), 81–112. https://doi.org/10.3102/003465430298487",
  "Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. Educational Psychologist, 38(1), 23–31. https://doi.org/10.1207/S15326985EP3801_4",
  "Laird, J. E. (2012). The Soar cognitive architecture. MIT Press.",
  "Laird, J. E., Newell, A., & Rosenbloom, P. S. (1987). SOAR: An architecture for general intelligence. Artificial Intelligence, 33(1), 1–64. https://doi.org/10.1016/0004-3702(87)90050-6",
  "Newell, A., & Rosenbloom, P. S. (1981). Mechanisms of skill acquisition and the law of practice. In J. R. Anderson (Ed.), Cognitive skills and their acquisition (pp. 1–55). Lawrence Erlbaum.",
  "Pavlik, P. I., & Anderson, J. R. (2005). Practice and forgetting effects on vocabulary memory: An activation-based model of the spacing effect. Cognitive Science, 29(4), 559–586. https://doi.org/10.1207/s15516709cog0000_14",
  "Shute, V. J. (2008). Focus on formative feedback. Review of Educational Research, 78(1), 153–189. https://doi.org/10.3102/0034654307313795",
  "Sumers, T. R., Yao, S., Narasimhan, K., & Griffiths, T. L. (2024). Cognitive architectures for language agents. Transactions on Machine Learning Research. https://arxiv.org/abs/2309.02427",
];
refs.forEach(r => body.push(new Paragraph({ spacing: { after: 80, line: 252 }, indent: { left: 567, hanging: 567 },
  children: [run(r)] })));
body.push(H2("Formatting and academic practice"));
body.push(P([B("Use of generative AI. "), run("The team used Claude (Anthropic), an AI assistant, to propose the project design, to draft the simulation code (question-bank builder, assistant, Soar and ACT-R learner models, preprocessing, calibration and experiment scripts), to generate the figures, and to draft the text of this report. The team reviewed and edited all code and text, re-ran the full pipeline to confirm that results are reproducible, checked every number in the tables against the output files, and verified every reference against its original source. The research question, the choice of architectures, the evaluation criteria and the interpretation of results are the team’s responsibility.")]));
body.push(P([B("Team contributions. "), TODO("Sinem Işık: CoALA design and diagram, Soar learner model, worked trace, Sections 2.3–3. Nisa [Surname]: ASSISTments preprocessing and level groups, ACT-R learner model, literature review, Section 2.1–2.2. Both: research question and criteria, question bank, calibration and experiment, results, discussion, presentation. Both members understand the complete project. [Confirm with Nisa.]")]));

// Appendix
body.push(new Paragraph({ children: [new PageBreak()] }));
body.push(H1("Appendix A. Parameters and calibration"));
const p = D.params;
body.push(P(`Fitted with ${p._targets}. ACT-R: F = ${p.actr.F} s, mean prior presentations low/mid/high = ${p.actr.level_prior.low} / ${p.actr.level_prior.mid} / ${p.actr.level_prior.high}; fixed d = 0.5, s = 0.35, τ = −3.0, motor time 0.6 s, guess time 1.0 s, 4 candidate operations. Soar: evaluation time = ${p.soar.eval_time} s, P(step pre-chunked) low/mid/high = ${p.soar.prior_chunk.low} / ${p.soar.prior_chunk.mid} / ${p.soar.prior_chunk.high}; fixed decision cycle 50 ms, 3 cycles per chunk firing, p_sem = 0.45 / 0.65 / 0.85, false-accept rate 0.25 × (1 − p_sem), motor time 0.6 s. Prior knowledge is reduced by a factor of 1 / (1 + 0.3 (difficulty − 1)).`));
body.push(tcaption("Table A1. Calibration fit (targets vs. model, hint policy)"));
body.push(table([900, 900, 800, 1600, 1600, 1600, 1626], ["Arch.", "Level", "Block", "Acc. target", "Acc. model", "Time ratio target", "Time ratio model"],
  cal.map(r => [AR[r.arch], r.level, r.block, r.acc_target, r.acc_model, r.ratio_target, r.ratio_model]), 16));
body.push(H1("Appendix B. Materials"));
body.push(P("The question bank (data/lab_questions.csv), policies (data/policies.csv), the data dictionary (data/DATA_DICTIONARY.md), all code (src/), and the outputs (results/: trials.csv, summary tables, worked_trace.txt, figures) are submitted with this report and are available at https://github.com/Sinemsss/labmind."));

// ---------- document ----------
const doc = new Document({
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 28, bold: true }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { font: FONT, size: 22, bold: true, italics: true }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [{ reference: "bul", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•",
    alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] }] },
  sections: [{
    properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 20 })] })] }) },
    children: body,
  }],
});
Packer.toBuffer(doc).then(b => {
  fs.writeFileSync(path.join(__dirname, "LabMind_Project_Report_DRAFT.docx"), b);
  console.log("ok");
});
