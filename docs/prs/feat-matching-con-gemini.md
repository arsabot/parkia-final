# feat(matching): explicar con Gemini por qué conviene cada lugar

## Qué cambia
- "Encontrá tu lugar ideal" (en la búsqueda y en el chat) tiene las mismas preguntas y no suma pasos.
- El algoritmo elige y ordena los candidatos como siempre (% de match incluido). Después, los mejores (4 en la búsqueda, 3 en el chat) van al backend y Gemini escribe una frase corta por cada uno explicando por qué le conviene. Por ejemplo: "Está a pasos del Obelisco, es techado, cuesta $4.800 la hora y tiene 12 lugares libres."
- **Solo datos reales:** el backend busca cada garaje en la base (precio, servicios, lugares libres, calificación y distancia al destino) y Gemini solo puede usar esos datos. Se descartan los `parking_id` que no estaban entre los candidatos y las frases largas se cortan.
- Mientras carga: "ParkIA está eligiendo tu lugar…" (ES/EN). Se mantienen el % de match y el sello "IA". En la búsqueda, la frase va primera entre los motivos; en la mejor opción va en el sello "Recomendado por ParkIA".
- **Respaldo:** sin clave, sin Django (modo Supabase), con error o si Gemini tarda más de 10 s, se muestran los motivos actuales del algoritmo, sin errores. 10 s es el mínimo de espera que acepta Gemini; en las pruebas respondió en 3 a 8 s.
- La clave se usa solo en el backend: endpoint nuevo `POST /api/assistant/match-reasons/`. Está abierto a visitantes, porque el matching se usa sin sesión, con un límite propio `assistant_match` de 60 por hora por IP (se cambia con `ASSISTANT_MATCH_RATE`).
- La frase sale en el idioma de la página.
- Tests: sin clave → vacío; un id inventado se descarta; el prompt solo incluye candidatos reales; un error de Gemini usa el respaldo.

## Cómo probarlo
1. Con `GEMINI_API_KEY` en `backend/.env`: `/search` → "Encontrá tu lugar ideal" → responder. Se ve "ParkIA está eligiendo tu lugar…" y después las frases en cada tarjeta.
2. En el chat: "✨ Encontrá tu lugar ideal" con las mismas respuestas.
3. En EN: las frases salen en inglés.
4. Sin clave: los mismos pasos muestran los motivos del algoritmo, sin errores.

## SQL a correr en Supabase
Ninguno. En producción (parkia.pages.dev, solo Supabase) no hay Django, así que ahí se ven los motivos del algoritmo, igual que el chat sin Gemini.

## Base
Sale de `fix/ajustes-finales`. Se mergea después de esa.
