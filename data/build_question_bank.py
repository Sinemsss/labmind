"""Builds data/lab_questions.csv: the self-generated LabMind task material.

Fictional teaching material, written for this project. The procedures are
simplified and generic; they are NOT institutional or manufacturer rules.
Each item is a procedure question whose answer is an ordered list of steps.
"""
import csv
from pathlib import Path

# policy_id -> text (fictional, mirrors the Week 11 shared-task corpus)
POLICIES = {
    "P01": "Equipment-specific training is required before operating any device.",
    "P02": "A laser-cutter operator must remain present; the interlock is never bypassed.",
    "P03": "A 3D printer runs only under the approved supervision procedure.",
    "P04": "If a device behaves unexpectedly, stop if safe and notify the supervisor.",
    "P06": "Hot tools are returned to their stand and switched off after use.",
    "P07": "Supply output is enabled only after voltage and current limits are set.",
}

# (device, question, [steps], difficulty 1-3, policy ids, safety_critical step index or -1)
ITEMS = [
    # 3D printer
    ("3D printer", "How do I start a print?", ["check training record", "level the bed", "load filament", "select file", "start print", "watch first layer"], 2, "P01;P03", -1),
    ("3D printer", "How do I change the filament?", ["heat nozzle", "retract filament", "insert new filament", "purge nozzle"], 1, "P01", -1),
    ("3D printer", "What do I do if the print detaches mid-job?", ["pause print", "notify supervisor", "remove detached part when cool"], 2, "P04", 1),
    ("3D printer", "Can I leave a print running?", ["check supervision procedure", "register print with supervisor", "stay reachable"], 2, "P03", 0),
    ("3D printer", "How do I remove a finished print?", ["wait for bed to cool", "flex build plate", "lift part"], 1, "P01", 0),
    ("3D printer", "How do I clear a nozzle clog?", ["heat nozzle", "push filament manually", "cold pull", "test extrusion", "log maintenance"], 3, "P04", -1),
    ("3D printer", "How do I calibrate the bed?", ["home axes", "place paper under nozzle", "adjust corner screws", "repeat each corner", "save calibration"], 3, "P01", -1),
    ("3D printer", "How do I shut down after use?", ["remove print", "cool nozzle", "power off", "clean bed"], 1, "P01", -1),
    # Laser cutter
    ("laser cutter", "How do I start the laser cutter?", ["check training record", "turn on extraction", "turn on chiller", "power on cutter", "load job"], 2, "P01;P02", 1),
    ("laser cutter", "How do I focus the laser?", ["open lid", "place focus gauge", "lower head to gauge", "lock head", "remove gauge"], 2, "P01", -1),
    ("laser cutter", "Which materials may I cut?", ["check approved materials list", "confirm material label", "ask supervisor if unlisted"], 1, "P01", 2),
    ("laser cutter", "What if a flame appears during cutting?", ["pause job", "keep lid closed", "notify supervisor"], 2, "P02;P04", 0),
    ("laser cutter", "Can I leave during a cut?", ["remain present", "pause job if leaving"], 1, "P02", 0),
    ("laser cutter", "How do I run a test cut?", ["set low power", "draw small square", "run job", "inspect cut", "adjust settings"], 3, "P01", -1),
    ("laser cutter", "How do I finish a session?", ["wait for fumes to clear", "open lid", "remove parts", "turn off chiller", "turn off extraction"], 2, "P01", 0),
    ("laser cutter", "How do I clean the lens?", ["power off cutter", "remove lens holder", "wipe with lens tissue", "refit holder", "log maintenance"], 3, "P01", 0),
    # Oscilloscope
    ("oscilloscope", "How do I measure a signal?", ["connect probe to channel", "attach ground clip", "touch probe to test point", "press autoset"], 1, "P01", 1),
    ("oscilloscope", "How do I compensate a probe?", ["connect probe to cal output", "view square wave", "adjust trimmer", "check flat top"], 2, "P01", -1),
    ("oscilloscope", "How do I set the trigger?", ["select trigger source", "set edge type", "adjust trigger level", "choose mode"], 2, "P01", -1),
    ("oscilloscope", "How do I measure frequency?", ["display stable waveform", "open measure menu", "select frequency", "read value"], 1, "P01", -1),
    ("oscilloscope", "How do I capture a single event?", ["set trigger level", "select single mode", "arm trigger", "wait for event", "save capture"], 3, "P01", -1),
    ("oscilloscope", "How do I measure mains-side circuits?", ["stop", "ask supervisor", "use differential probe only"], 3, "P01;P04", 0),
    ("oscilloscope", "How do I save a screenshot?", ["insert usb drive", "press save", "choose image format", "confirm"], 1, "P01", -1),
    ("oscilloscope", "How do I compare two channels?", ["connect both probes", "enable both channels", "match vertical scales", "use math or overlay"], 2, "P01", -1),
    # Soldering station
    ("soldering station", "How do I start soldering?", ["check training record", "turn on fume extractor", "set temperature", "wait for heat up", "tin the tip"], 2, "P01", 1),
    ("soldering station", "How do I solder a through-hole part?", ["insert part", "heat pad and lead", "feed solder", "remove solder then iron", "trim lead"], 2, "P01", -1),
    ("soldering station", "How do I remove solder?", ["heat joint", "apply desoldering pump", "trigger pump", "clean pump"], 2, "P01", -1),
    ("soldering station", "Where do I put the iron between joints?", ["place iron in stand"], 1, "P06", 0),
    ("soldering station", "How do I finish a session?", ["tin the tip", "place iron in stand", "switch off station", "turn off fume extractor"], 1, "P06", 2),
    ("soldering station", "What if the iron smokes heavily?", ["place iron in stand", "switch off station", "notify supervisor"], 2, "P04;P06", 1),
    ("soldering station", "How do I solder an SMD part?", ["apply flux", "tin one pad", "place part with tweezers", "tack one side", "solder other side"], 3, "P01", -1),
    ("soldering station", "How do I clean the tip?", ["heat iron", "wipe on brass wool", "re-tin tip"], 1, "P06", -1),
    # Bench power supply
    ("power supply", "How do I power a circuit?", ["disable output", "set voltage", "set current limit", "connect leads", "enable output"], 2, "P07", 4),
    ("power supply", "How do I set a current limit?", ["disable output", "short output leads", "adjust current knob", "remove short"], 3, "P07", 0),
    ("power supply", "What if the circuit draws too much current?", ["disable output", "disconnect circuit", "notify supervisor"], 2, "P04;P07", 0),
    ("power supply", "How do I use two channels in series?", ["disable outputs", "select series mode", "set voltages", "connect leads", "enable output"], 3, "P07", 4),
    ("power supply", "How do I read output current?", ["enable output", "read current display"], 1, "P07", -1),
    ("power supply", "How do I switch off safely?", ["disable output", "disconnect leads", "power off"], 1, "P07", 0),
    ("power supply", "How do I check polarity?", ["identify red terminal", "identify black terminal", "match circuit polarity"], 1, "P07", 2),
    ("power supply", "How do I set a precise voltage?", ["disable output", "use fine knob", "check with multimeter", "enable output"], 2, "P07", 3),
]


def main():
    out = Path(__file__).parent / "lab_questions.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["item_id", "device", "question", "steps", "n_steps", "difficulty",
                    "policy_ids", "safety_critical_step"])
        for i, (dev, q, steps, diff, pol, crit) in enumerate(ITEMS, start=1):
            w.writerow([f"Q{i:02d}", dev, q, " | ".join(steps), len(steps), diff, pol, crit])
    pol_out = Path(__file__).parent / "policies.csv"
    with pol_out.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["policy_id", "text", "status"])
        for k, v in POLICIES.items():
            w.writerow([k, v, "current"])
    print(f"wrote {len(ITEMS)} items -> {out}")


if __name__ == "__main__":
    main()
