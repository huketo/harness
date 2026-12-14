---
name: reframe
description: 코드·프롬프트·설계 초안이 풀고 있는 문제에 해당 영역의 전문 용어와 인접 분야의 해법을 입혀 프레임을 다시 잡을 때 쓴다. "/reframe", 전문 용어·다른 분야 관점으로 문제 재정의·요구문 재작성. 선호 구체화(`akinator`), 아이디어 발산(`brainstorming`), 확정 용어 기록(`domain-modeling`), 수치 오라클 계약(`hard-oracle`), 문장 다듬기(`writing-for-humans`), 일반 코드·문서 수정에는 쓰지 않는다.
---

# Reframe

Read-only analysis: never create, edit, or rename files in the workspace. Return the analysis and rewritten text in the reply.

Start from the user's actual files, code, and description, not a summary. If `GLOSSARY.md` or `docs/adr/` exists, read it first: keep settled local terms intact, flag any conflict, and clearly separate newly borrowed concepts from settled local vocabulary.

If the input could name more than one distinct problem, first list 2 to 3 candidate problems, each with the one term that names it and the distinguishing sign that tells it apart from the others. Pick the most likely one, say why, and run the four steps on it.

1. **Expert terms (6 to 10, ranked by how much each changes what gets built).** For each term, give:
   - the word and its meaning in one plain sentence;
   - the exact part of their code, doc, or description it names;
   - one real project, paper, or system that uses it that way;
   - what it lets them ask an agent for;
   - its trade-off or when adopting it is over-engineering.
2. **Neighboring fields (2 to 3).** Pick 2 to 3 neighboring fields that solved the same shape of problem under other names. For each, state what carries over, **where the analogy breaks**, and which terms come back.
3. **Unmentioned concerns.** Name what they did not mention but should care about.
4. **Rewrite.** Rewrite their prompt, problem statement, or draft in the reply using the new terms while preserving settled local glossary terms.

## Citations

Include a URL only if you opened it and confirmed it uses the term that way. Cut any link you cannot confirm; cite the project, paper, or system name without a guessed URL. No padding.

## Completion check

Before finishing: zero workspace files were created or modified; every term has all five items; every neighboring field states where the analogy breaks; no unverified URL appears; the reply ends with the rewritten text.
