import {evidence} from './evidence.mjs';
const cards=await evidence(true);
console.log('Captured and verified',cards.size,'redacted search receipts.');
