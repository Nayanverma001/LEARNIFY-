import sys
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from safe_math import safe_parse
from math_solver import solve_math, verify_math


def test_normal_expressions_pass():
    res = solve_math("solve_equation", "2*x + 5 = 17")
    assert res["success"] is True
    assert "6" in res["result"]

    v = verify_math("2*x + 5 = 17", "6")
    assert v["verified"] is True
    assert v["is_correct"] is True

    expr = safe_parse("sin(x) + cos(x) + pi")
    assert expr is not None


@pytest.mark.parametrize(
    "malicious",
    [
        "__import__('os').system('id')",
        "().__class__.__base__.__subclasses__()",
        "x + " + "1+" * 120 + "1",
        "eval('1+1')",
        "open('/etc/passwd')",
        "unknown_func(x)",
        "lambda x: x",
        "[x for x in range(10)]",
    ],
)
def test_malicious_inputs_rejected(malicious):
    with pytest.raises(ValueError):
        safe_parse(malicious)
