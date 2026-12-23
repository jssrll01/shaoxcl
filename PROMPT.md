Build a 9:16 Christmas 2026 Facebook Story: audio-reactive particle portrait.
Workflow: Acode terminal only (cat/EOF pastes), 4 pastes, never use exit or set -e.
Stack: Vite, React, three, @react-three/fiber, Web Audio. No extra UI libraries.
Media: bundled from src/assets (images, videos, optional mp3). No image hosting.
Render: one InstancedMesh, 80x100 grid, precomputed buffers, target 60fps.
Audio: built-in Jingle Bells synth or own file; bass = depth/zoom, highs = glints.
Timeline: 0 snow, 1.5 shot 1, 5.5 burst, 6.5 shot 2, 10.5 burst, 11.5 shot 3 + title, 15 end.
Look: matte black, white type, blue #2563EB accent. Keep text out of top 14% / bottom 20%.
Fallback: placeholder art if assets are empty.
