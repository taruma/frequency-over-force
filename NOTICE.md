# NOTICE

**Frequency Over Force — Interactive 3D Playback Observatory**
Copyright (c) 2026 Taruma Sakti. Released under the [MIT licence](LICENSE).

## Third-party sources

This project ports code and vendors data from three MIT-licensed projects by the
same author. The MIT licence requires the copyright notice and the permission
notice to travel with copies or substantial portions of the work, so both are
reproduced here.

| Source | Copyright | What this repository took |
| :-- | :-- | :-- |
| **StageFlow** — <https://github.com/taruma/stageflow> | © 2026 Taruma Sakti | The 18-module `src/core` closure (score parser, frame engine, entity/camera/DoF evaluators, `schema/scoreSchemaTypes`) ported verbatim; `src/stage` components adapted and trimmed; the vendored score `data/source/stageflow_frequency-over-force.yaml` |
| **SceneFlow** — <https://github.com/taruma/SceneFlow> | © 2026 Taruma Sakti Megariansyah | Cue semantics (inclusive windows, per-type lead/lag settings) re-implemented in `src/core/cues`; the vendored cue export `data/source/sceneflow_frequency-over-force.json` |
| **ScriptFlow** — <https://github.com/taruma/ScriptFlow> | © 2026 Taruma Sakti | `types.ts` and `parser.ts` ported verbatim into `src/core/script`; the vendored script export `data/source/scriptflow_frequency-over-force.json` |

### MIT License (applies to each source above)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Credits

Built with **MiniMax M4** (MiniMax Code).

## Film and script content

The film, screenplay and director's notes are the author's own work; the vendored
script export links to the published screenplay at
<https://taruma.substack.com/p/the-script-frequency-over-force>.