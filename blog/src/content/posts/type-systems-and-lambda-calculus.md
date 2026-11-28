---
title: 类型系统与 Lambda 演算笔记
date: 2026-06-03
description: 从无类型 Lambda 演算到简单类型推导，用最小的形式化规则理解类型安全。
tags:
  - 技术
  - 编程语言
---

如果把现代编程语言的语法糖一层层剥开，留在最底层的计算模型往往简洁得惊人。无类型 $\lambda$-演算只用三条构造规则就能表达一切可计算函数：变量、抽象与应用。

## 语法与 $\beta$-归约

形式化地，项（term）的语法由如下 BNF 给出：

$$
e ::= x \mid \lambda x.\, e \mid e_1\, e_2
$$

计算的核心仅有一条替换规则，即 $\beta$-归约：

$$
(\lambda x.\, e_1)\, e_2 \longrightarrow_{\beta} e_1[x \mapsto e_2]
$$

> [!tip] 避免变量捕获
> 在执行替换 $e_1[x \mapsto e_2]$ 时，若 $e_2$ 中的自由变量恰好被 $e_1$ 内部的某个 $\lambda$ 绑定，必须先进行 $\alpha$-重命名，否则会改变语义。

## 引入简单类型（STLC）

无类型演算虽然图灵完备，却也允许构造出永不终止的项，例如 $\Omega = (\lambda x.\, x\, x)(\lambda x.\, x\, x)$。为函数参数显式标注类型后，我们可以用三条推导规则在运行前静态排除非法应用：

$$
\frac{\Gamma, x:\tau_1 \vdash e : \tau_2}{\Gamma \vdash (\lambda x:\tau_1.\, e) : \tau_1 \to \tau_2} \quad (\text{T-Abs})
$$

$$
\frac{\Gamma \vdash e_1 : \tau_1 \to \tau_2 \quad \Gamma \vdash e_2 : \tau_1}{\Gamma \vdash e_1\, e_2 : \tau_2} \quad (\text{T-App})
$$

在 TypeScript 中，我们可以用带标签联合类型直接写出一个极简的类型检查器骨架：

```ts title="typecheck.ts"
export type Type =
  | { kind: 'base'; name: 'Int' | 'Bool' }
  | { kind: 'arrow'; from: Type; to: Type };

export type Expr =
  | { kind: 'var'; name: string }
  | { kind: 'abs'; param: string; paramType: Type; body: Expr }
  | { kind: 'app'; fn: Expr; arg: Expr };

export function typeEquals(a: Type, b: Type): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'base' && b.kind === 'base') return a.name === b.name;
  if (a.kind === 'arrow' && b.kind === 'arrow') {
    return typeEquals(a.from, b.from) && typeEquals(a.to, b.to);
  }
  return false;
}

export function typecheck(env: Map<string, Type>, expr: Expr): Type {
  switch (expr.kind) {
    case 'var': {
      const found = env.get(expr.name);
      if (!found) throw new Error(`Unbound variable: ${expr.name}`);
      return found;
    }
    case 'abs': {
      const nextEnv = new Map(env);
      nextEnv.set(expr.param, expr.paramType);
      const returnType = typecheck(nextEnv, expr.body);
      return { kind: 'arrow', from: expr.paramType, to: returnType };
    }
    case 'app': {
      const fnType = typecheck(env, expr.fn);
      const argType = typecheck(env, expr.arg);
      if (fnType.kind !== 'arrow' || !typeEquals(fnType.from, argType)) {
        throw new Error('Function application type mismatch');
      }
      return fnType.to;
    }
  }
}
```

> [!warning] 表达能力与终止性的权衡
> 简单类型 $\lambda$-演算满足强规范化（Strong Normalization）：每个通过类型检查的程序都必然在有限步内停机。为了重新获得通用递归能力，实用语言通常会额外引入不动点组合子 `fix` 或递归定义语法。

## 小结

好的类型系统就像页面上的标尺：它本身不替你写逻辑，但会在结构偏离轨道的第一时间发出清晰克制的提示。
