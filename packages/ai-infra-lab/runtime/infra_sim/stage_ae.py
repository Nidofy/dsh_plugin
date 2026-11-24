def observe(module, step, case):
    return getattr(module, step)(*case["args"])
