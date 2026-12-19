import jwt from 'jsonwebtoken';

// Usage: JWT_SECRET=... npm run token -- <userId> <buyer|seller|admin> [shopId]
const [sub = 'buyer_1', role = 'buyer', shopId] = process.argv.slice(2);
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('Set JWT_SECRET first');
console.log(jwt.sign({ sub, role, ...(shopId ? { shopId } : {}) }, secret, { algorithm: 'HS256', expiresIn: '7d' }));
