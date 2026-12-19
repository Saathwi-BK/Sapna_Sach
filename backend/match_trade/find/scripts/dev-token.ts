import jwt from 'jsonwebtoken';

// Makes a test token in Part 2's format (backend/shared/src/auth.ts).
// Usage: AUTH_JWT_SECRET=... npm run token -- <userId uuid> [user|admin]
// A user counts as a seller when they own a published shop (shops."ownerId" = userId).
const [sub = '00000000-0000-4000-8000-000000000001', role = 'user'] = process.argv.slice(2);
const secret = process.env.AUTH_JWT_SECRET ?? process.env.JWT_SECRET;
if (!secret) throw new Error('Set AUTH_JWT_SECRET first');
console.log(jwt.sign({ role }, secret, { algorithm: 'HS256', subject: sub, issuer: 'sapna-sach', expiresIn: '7d' }));
