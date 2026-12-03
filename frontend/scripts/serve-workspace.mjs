import { fileURLToPath } from 'node:url';
import { createStaticServer } from '../../backend/server.mjs';

const port = Number(process.env.PORT || 4173);
const directory = fileURLToPath(new URL('../../dist-workspace/', import.meta.url));
const server = createStaticServer(directory);
server.listen(port, '127.0.0.1', () => console.log(`Pawtown Asset Studio · http://localhost:${server.address().port}/`));
