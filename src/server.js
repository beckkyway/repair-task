import { createApp } from './app.js';

const PORT = process.env.PORT || 8000;
const app = createApp();

app.listen(PORT, () => {
  console.log(`Repair Requests app running at http://localhost:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
