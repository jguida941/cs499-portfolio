# Portfolio

[![Portfolio](https://img.shields.io/badge/Portfolio-View_Website-0969da?style=flat-square&logo=githubpages&logoColor=white)](https://jguida941.github.io/portfolio/)
![PyQt6 WebAssembly](https://img.shields.io/badge/PyQt6-Pyodide%20%2B%20WebAssembly-FFD43B?style=flat-square&logo=python&logoColor=FFD43B&labelColor=3776AB)
![GitHub Pages](https://img.shields.io/badge/Hosted_on-GitHub_Pages-30363d?style=flat-square&logo=github)
![Software Engineering](https://img.shields.io/badge/Focus-Software_Engineering-475569?style=flat-square)
![Software Assurance](https://img.shields.io/badge/Focus-Software_Assurance-475569?style=flat-square)
![Private Source](https://img.shields.io/badge/Source-Private-30363d?style=flat-square&logo=github)

This repo brings together previous academic projects, independently developed software, open-source contributions, and engineering case studies.

Includes code reviews, architectural analysis, interactive demonstrations, and testing to showcase how I investigate engineering problems, trace their underlying causes, and evaluate potential solutions. Each case study presents the relevant implementation, technical challenges, architectural decisions, supporting evidence, and remaining limitations and trade-offs. 

This reflects my broader approach to software engineering: understanding systems at their source, investigating how failures propagate across components, and developing solutions that improve correctness, reliability, performance, and maintainability.

In an era of AI-assisted development, I believe this approach is more important than ever. The ability to generate code does not replace the need to understand its behavior, evaluate the architectural decisions behind it, and verify that the resulting software is reliable.

Not every aspect of software behavior can be exhaustively tested. Semantic defects can remain undetected even when code compiles, tests pass, and CI reports success. A passing test does not necessarily mean the software behaves as intended or that the test itself adequately verifies the intended behavior.

These challenges are how I go about solving problems at SemVerity Labs, where I am developing software and experimenting with different approaches to defect discovery, architectural evaluation, software correctness, and evidence-driven verification.
I will continue updating this with selected projects, investigations, architectural decisions, and examples of how I go about and solve software engineering problems.

This repository contains only the generated static website. The authoritative source, content, build tools, and publication process are maintained in the private `portfolio-private` repository.

| Path | Contents |
|---|---|
| `index.html` | The portfolio home page and entry point. |
| `pages/` | The three case studies and the supporting pages. |
| `assets/css/`, `assets/js/` | Styles and scripts. |
| `assets/images/` | Reviewed screenshots; `more-work/` holds other projects. |
| `downloads/source/` | Original and enhanced source for each artifact. |
| `downloads/documents/` | Narratives, enhancement plan and code review journal. |

`build-manifest.json` lists every published file with its size and SHA-256 and
states whether the submission is a draft or complete.

`portfolio-private` repo contains the authoritative portfolio source, content, build tools, automated testing, contracts, and publication scripts

`portfolio-private` private repository contains the authoritative portfolio source, content, build tools, automated tests, contracts, and publication scripts. This public repository contains soley the generated website and publication artifacts.
