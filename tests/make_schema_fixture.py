"""Creates a SMALL FAKE file in the ASSISTments skill-builder column format.
It only tests that assistments_preprocess.py runs. Its numbers mean nothing
and must never be reported as results."""
import csv, random
rng = random.Random(1)
cols = ["order_id","assignment_id","user_id","assistment_id","problem_id","original","correct",
        "attempt_count","ms_first_response","tutor_mode","answer_type","sequence_id","student_class_id",
        "position","type","base_sequence_id","skill_id","skill_name","teacher_id","school_id","hint_count"]
oid = 1
with open("tests/fake_assistments_schema.csv","w",newline="") as f:
    w = csv.writer(f); w.writerow(cols)
    for u in range(90):
        ab = rng.random()
        for k in range(20):
            sk = rng.choice([1,2,3]); c = int(rng.random() < min(.95, ab + .03*k))
            w.writerow([oid,1,u,1,1,1,c,1,int(rng.uniform(5000,40000)*(1-.02*k)),"tutor","algebra",1,1,1,"MasteryLearning",1,sk,"s",1,1,int(not c and rng.random()<.4)])
            oid += 1
