# LCS Codebreaker

A standalone, zero-dependency 2D cipher-cracking web game and **Longest Common Subsequence (LCS)** Dynamic Programming visualizer styled as a retro amber-phosphor CRT terminal.

## Algorithm & Complexity

Given two intercepted transmission strings $A$ (length $m$) and $B$ (length $n$), the 2D DP table `dp[0..m][0..n]` computes the length of the longest common subsequence using:

$$
dp[i][j] =
\begin{cases}
0 & \text{if } i = 0 \text{ or } j = 0 \\
dp[i-1][j-1] + 1 & \text{if } A[i-1] = B[j-1] \quad (\nwarrow) \\
\max(dp[i-1][j],\; dp[i][j-1]) & \text{if } A[i-1] \neq B[j-1] \quad (\uparrow / \leftarrow)
\end{cases}
$$

- **Time Complexity:** $O(m \cdot n)$ to fill the 2D table, plus $O(m + n)$ to reconstruct the optimal alignment via the diagonal backtrack path.
- **Space Complexity:** $O(m \cdot n)$ for the DP value and direction tables.

## Features

- **Manual Cipher-Cracking Mode:** Click matching characters across `SIGNAL_A` and `SIGNAL_B` in left-to-right order to decode the optimal subsequence.
- **Interactive 2D DP Matrix Canvas:** 60fps `<canvas>` rendering with `↖` diagonal match arrows, `↑`/`←` carry arrows, hover cell inspection, and particle feedback.
- **Step & Auto-Solve Visualizer:** Step cell-by-cell through the DP recurrence and watch the diagonal backtrack path reconstruct the optimal alignment in real time.
- **Difficulty Presets & Custom Signals:** Switch between `ROOKIE`, `AGENT`, and `MASTER`, or inject any custom string pair (up to 12 characters each).
- **Web Audio API Synth:** Procedural retro terminal sound effects with a mute toggle (`M`).

## Controls

| Input | Action |
| :--- | :--- |
| **Click Tiles** | Select matching characters in `SIGNAL_A` & `SIGNAL_B` |
| **Hover / Click Matrix** | Inspect `dp[i][j]` recurrence details |
| `N` | Generate a new intercepted signal pair |
| `S` | Step DP table fill / backtrack path |
| `Space` or `A` | Toggle Auto-Solve |
| `Z` | Undo last manual match |
| `H` | Highlight next optimal match hint |
| `R` | Reset current puzzle |
| `M` | Mute / unmute synthesized audio |

## How to Run Locally

Open `index.html` directly in any modern browser, or serve the folder with any static HTTP server:

```bash
npx serve .
```
