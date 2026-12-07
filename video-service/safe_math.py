import concurrent.futures
import re
from sympy import (
    Eq,
    Symbol,
    acos,
    asin,
    atan,
    cos,
    exp,
    log,
    pi,
    E,
    sin,
    sqrt,
    tan,
    Abs,
)
from sympy.parsing.sympy_parser import (
    implicit_multiplication_application,
    parse_expr,
    standard_transformations,
)

MAX_EXPR_LEN = 200
_ALLOWED_CHARS_RE = re.compile(r"^[0-9a-zA-Z\s+\-*/^().,=]+$")
_IDENT_RE = re.compile(r"[a-zA-Z_][a-zA-Z0-9_]*")

_FORBIDDEN_SUBSTRINGS = (
    "__",
    "'",
    '"',
    "`",
    ";",
    "[",
    "]",
    "{",
    "}",
    "\\",
)

_FORBIDDEN_WORDS = {"import", "lambda", "exec", "eval", "open"}

_ALLOWED_FUNCS = {
    "sin": sin,
    "cos": cos,
    "tan": tan,
    "log": log,
    "ln": log,
    "sqrt": sqrt,
    "exp": exp,
    "abs": Abs,
    "asin": asin,
    "acos": acos,
    "atan": atan,
}

_ALLOWED_CONSTANTS = {
    "pi": pi,
    "e": E,
}

_TRANSFORMATIONS = standard_transformations + (implicit_multiplication_application,)


def _validate_and_build_locals(raw: str) -> dict:
    if not isinstance(raw, str):
        raise ValueError("Expression must be a string.")
    expr = raw.strip()
    if not expr:
        raise ValueError("Expression cannot be empty.")
    if len(expr) > MAX_EXPR_LEN:
        raise ValueError(f"Expression exceeds maximum length of {MAX_EXPR_LEN} characters.")

    for bad in _FORBIDDEN_SUBSTRINGS:
        if bad in expr:
            raise ValueError("Expression contains forbidden characters.")

    if not _ALLOWED_CHARS_RE.match(expr):
        raise ValueError("Expression contains unsupported characters.")

    local_dict = {}
    local_dict.update(_ALLOWED_FUNCS)
    local_dict.update(_ALLOWED_CONSTANTS)

    for ident in _IDENT_RE.findall(expr):
        lower = ident.lower()
        if lower in _FORBIDDEN_WORDS:
            raise ValueError(f"Forbidden identifier: {ident}")
        if ident in _ALLOWED_FUNCS or ident in _ALLOWED_CONSTANTS:
            continue
        if len(ident) == 1 and ident.isalpha():
            local_dict[ident] = Symbol(ident)
            continue
        raise ValueError(f"Unknown or disallowed identifier: {ident}")

    return local_dict


def safe_parse(expr: str):
    """Safely parse a mathematical expression or equation into SymPy without eval exposure."""
    local_dict = _validate_and_build_locals(expr)
    cleaned = expr.strip().replace("^", "**")
    restricted_globals = {"__builtins__": {}}

    if "=" in cleaned:
        parts = cleaned.split("=")
        if len(parts) != 2 or not parts[0].strip() or not parts[1].strip():
            raise ValueError("Equation must contain a single '=' with left and right sides.")
        lhs = parse_expr(
            parts[0].strip(),
            local_dict=local_dict,
            global_dict=restricted_globals,
            transformations=_TRANSFORMATIONS,
            evaluate=True,
        )
        rhs = parse_expr(
            parts[1].strip(),
            local_dict=local_dict,
            global_dict=restricted_globals,
            transformations=_TRANSFORMATIONS,
            evaluate=True,
        )
        return Eq(lhs, rhs)

    return parse_expr(
        cleaned,
        local_dict=local_dict,
        global_dict=restricted_globals,
        transformations=_TRANSFORMATIONS,
        evaluate=True,
    )


def run_with_timeout(fn, *args, timeout_seconds: float = 5.0, **kwargs):
    """Execute a math operation with a hard timeout."""
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(fn, *args, **kwargs)
        try:
            return future.result(timeout=timeout_seconds)
        except concurrent.futures.TimeoutError as exc:
            raise TimeoutError("Math evaluation timed out.") from exc
