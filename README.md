# LabMind — level-adapted feedback in a lab equipment assistant (Soar vs. ACT-R)

Cognitive Architectures project, 2026–2027 Fall · Sinem Işık & Nisa

A CoALA-organised assistant gives feedback on lab-equipment procedure questions.
Simulated students with low, mid or high prior knowledge are modelled twice: as a
reduced **Soar** learner (impasse → subgoal → chunking) and as a reduced **ACT-R**
learner (base-level activation → retrieval latency). Both are classroom-scale
re-implementations, not the official runtimes.

## Layout
```
data/   lab_questions.csv, policies.csv, build_question_bank.py, DATA_DICTIONARY.md
config/ placeholder_targets.json   (assumed shapes; replaced by real ASSISTments targets)
src/    items.py, assistant.py (CoALA agent), soar_student.py, actr_student.py,
        assistments_preprocess.py, calibrate.py, experiment.py
tests/  make_schema_fixture.py (fake file in the ASSISTments format; tests code only)
results/ outputs (CSV, figures, worked trace)
```

## Reproduce (Python ≥ 3.10, matplotlib)
```
python data/build_question_bank.py
python src/assistments_preprocess.py path/to/skill_builder_data_corrected.csv   # optional, real targets
python src/calibrate.py                     # fits parameters -> results/fitted_params.json
python src/experiment.py --params results/fitted_params.json   # 2 archs x 3 levels x 4 feedback x 150 students
```
All randomness is seeded, so the same inputs give the same outputs.

## Calibration data used for the reported results
`skill_builder_data.csv` (original 2009–2010 release, 525,534 rows). The script
removes the known duplicate order × skill rows. After filtering: 306,160 rows,
4,155 students, 3,432 with a level (949 low / 782 mid / 1,701 high).
If `results/calibration_targets.json` is missing, calibration falls back to
`config/placeholder_targets.json` (assumed shapes, used only for the pilot run).
