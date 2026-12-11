import { createAddendumApp } from './app.js';

const PORT = Number(process.env.PORT || 4050);
const server = createAddendumApp();

server.listen(PORT, () => {
  console.log(`Sapne Sach Addendum backend listening on http://127.0.0.1:${PORT}`);
});
