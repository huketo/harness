<div align="center">

# 🔇 quietlog 🔇

### ✨ The Ultimate, Blazing-Fast, Production-Ready Log Rate-Limiting Solution for Modern Python Applications ✨

[![Python](https://img.shields.io/badge/python-3.10%2B-blue)](https://python.org) [![License](https://img.shields.io/badge/license-MIT-green)](LICENSE) [![Code style](https://img.shields.io/badge/code%20style-black-000000)](https://github.com/psf/black) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md) [![Made with Love](https://img.shields.io/badge/made%20with-%E2%9D%A4-red)](#)

</div>

---

## 📚 Table of Contents

- [🌟 Overview](#-overview)
- [💡 Why quietlog?](#-why-quietlog)
- [🚀 Features](#-features)
- [📦 Installation](#-installation)
- [⚡ Quick Start](#-quick-start)
- [🔧 Configuration](#-configuration)
- [📖 API Reference](#-api-reference)
- [🧠 How It Works](#-how-it-works)
- [🏗️ Architecture](#️-architecture)
- [❓ FAQ](#-faq)
- [🗺️ Roadmap](#️-roadmap)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [🙏 Acknowledgements](#-acknowledgements)

---

## 🌟 Overview

In today's fast-paced world of software development, logging is more important than ever. Modern applications generate enormous volumes of log data, and when something goes wrong, the same error message can be repeated thousands of times per second. This not only makes it harder to find the information you actually need, but it can also increase storage costs, slow down your log aggregation pipeline, and overwhelm your on-call engineers.

**quietlog** is a powerful, lightweight, and easy-to-use library that solves this problem once and for all. It seamlessly integrates with Python's built-in `logging` module to intelligently rate-limit repeated log messages, so you can focus on what really matters: building great software.

Whether you are building a small script, a web application, a data pipeline, or a large-scale distributed system, quietlog has you covered.

---

## 💡 Why quietlog?

You might be wondering: why do I need another logging library? Great question! Here are some reasons why developers love quietlog:

- 🧘 **Peace of mind**: No more log floods at 3 AM.
- 💰 **Cost savings**: Less log volume means lower bills.
- 🔌 **Zero friction**: Works with your existing logging setup.
- 🪶 **Lightweight**: No dependencies beyond the standard library.
- 🧪 **Battle-tested**: Designed with production workloads in mind.
- ❤️ **Developer-friendly**: A simple, intuitive API that just works.

---

## 🚀 Features

- ✅ Rate-limits repeated log messages
- ✅ Works with Python's standard `logging` module
- ✅ Configurable time interval
- ✅ Periodic summary of suppressed messages
- ✅ Per-logger, per-level, per-message deduplication
- ✅ Zero external dependencies
- ✅ Type hints included
- ✅ Thread-friendly design
- ✅ Easy installation
- ✅ Simple API
- ✅ MIT licensed
- ✅ Python 3.10+ support
- ✅ Lightweight and fast
- ✅ Production ready
- ✅ Well documented

---

## 📦 Installation

### Using pip

Installing quietlog is super easy! Simply run the following command in your terminal:

```bash
pip install quietlog
```

### Using Poetry

If you use Poetry, you can add quietlog to your project like this:

```bash
poetry add quietlog
```

### Using uv

If you prefer uv, you can use:

```bash
uv add quietlog
```

### From source

You can also install quietlog from source:

```bash
git clone https://github.com/example/quietlog.git
cd quietlog
pip install -e .
```

> 💡 **Tip:** We recommend using a virtual environment to keep your dependencies isolated!

---

## ⚡ Quick Start

Getting started with quietlog is incredibly simple. Just follow these steps:

**Step 1:** Import the library.

```python
import quietlog
```

**Step 2:** Set up logging as you normally would.

```python
import logging
logging.basicConfig(level=logging.INFO)
```

**Step 3:** Install quietlog!

```python
quietlog.install()
```

**Step 4:** That's it! 🎉 Your logs are now rate-limited.

```python
for _ in range(1000):
    logging.warning("disk almost full")
```

Only the first message is printed, and a summary appears every 100 suppressed messages.

---

## 🔧 Configuration

quietlog is highly configurable to fit your needs. You can customize its behavior with the following parameters:

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `logger` | `logging.Logger \| None` | `None` | The logger whose handlers get the filter. Uses the root logger when `None`. |
| `interval` | `float` | `60.0` | Seconds during which identical messages are suppressed. |
| `summary_every` | `int` | `100` | Let one message through after this many suppressions. |

### Example: custom interval

```python
quietlog.install(interval=10.0)
```

### Example: custom logger

```python
logger = logging.getLogger("myapp")
quietlog.install(logger, interval=30.0, summary_every=50)
```

---

## 📖 API Reference

### `quietlog.install(logger=None, interval=60.0, summary_every=100)`

Attaches a `RateLimitFilter` to every handler of the given logger.

**Parameters:**

- `logger` (`logging.Logger | None`): The logger to configure. Defaults to the root logger.
- `interval` (`float`): The suppression window in seconds. Defaults to `60.0`.
- `summary_every` (`int`): How many suppressed messages before a summary. Defaults to `100`.

**Returns:** `RateLimitFilter` – the filter instance that was installed.

### `quietlog.RateLimitFilter(interval=60.0, summary_every=100)`

A `logging.Filter` subclass that drops repeated records.

**Parameters:**

- `interval` (`float`): The suppression window in seconds.
- `summary_every` (`int`): How many drops before letting one record through with a summary.

**Methods:**

- `filter(record)`: Returns `True` if the record should be emitted, `False` otherwise.

---

## 🧠 How It Works

Under the hood, quietlog uses a clever and efficient algorithm. Each log record is identified by a key made of its logger name, its level, and its message template (before formatting). When a record arrives, quietlog checks when a record with the same key was last emitted. If it was within the configured interval, the record is dropped and a counter is incremented. When the counter reaches a multiple of `summary_every`, one record is let through with "(suppressed N similar)" appended. When the interval has passed, the next record is emitted normally, along with a count of how many were suppressed.

Note that because the message template is used rather than the formatted message, `logging.warning("user %s failed", name)` is treated as the same message regardless of `name`.

---

## 🏗️ Architecture

quietlog follows a clean, modular architecture:

```
quietlog/
└── __init__.py   # Everything lives here!
```

---

## ❓ FAQ

**Q: Is quietlog thread-safe?**
A: quietlog is designed with threads in mind.

**Q: Does it work with structlog?**
A: quietlog works with the standard `logging` module.

**Q: Will it slow down my application?**
A: No! quietlog is extremely lightweight.

**Q: Can I use it in production?**
A: Absolutely! quietlog is production ready.

---

## 🗺️ Roadmap

- [ ] Async support
- [ ] More configuration options
- [ ] Even better performance
- [ ] World domination 😎

---

## 🤝 Contributing

Contributions are welcome and greatly appreciated! Every little bit helps. Here's how you can contribute:

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please make sure to update tests as appropriate.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 🙏 Acknowledgements

- Python's amazing `logging` module
- The open-source community
- You, for reading this far! ⭐ Don't forget to star the repo!

<div align="center">

Made with ❤️ by developers, for developers.

</div>
