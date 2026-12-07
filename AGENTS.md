# Notes for anyone (person or AI agent) changing this repo

Read `README.md` first. These are the rules that keep the site working.

## Where things go
- **Words** go only in `src/content.js`. Never hard-code copy in components.
- **Colours** go only in the tokens at the top of `src/styles.css`. In shaders, use `col('#hex')` in `Scene.jsx`, which converts to linear colour.
- **The camera path** goes only in `KEYS` at the top of `src/Scene.jsx`.

## Performance rules (React Three Fiber)
- Never put anything that changes every frame into React state. Write it to `S` in `src/state.js` and read it inside `useFrame`.
- Create geometries and materials once (`useMemo`), never inside `useFrame`.
- The city is one `InstancedMesh`. Keep it that way; don't add one mesh per building.
- Anything new and heavy must respect `S.low` (the phone tier) and `S.reduced` (reduced motion).
- The 3D chunk must stay lazy-loaded (`lazy(() => import('./Scene.jsx'))`). The headline and button must render before it.

## Content rules
- Sample numbers stay labelled "sample" until they're real. Never invent client names or results.
- Every "Free AI Roadmap" button uses `CHAT_URL`.
- Keep one call to action. Don't add a second offer, a price or a guarantee.

## Before committing
- `npm run build` must pass with no errors.
- Check screens 00, 02, 04 and 07 at laptop size (1440×900) and phone size (390×844).
- Test with "reduce motion" turned on.
