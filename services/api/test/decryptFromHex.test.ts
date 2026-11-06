import { decryptFromHex } from '../src/common/utils';

const key = 'BYHDaz3gV7lnn97R';

console.log(decryptFromHex('60e86cd1eb1dc3fe5b630b92b6b27d72daec60ec032e6fb8bc6c61470ca020a6', key));

// import * as crypto from 'crypto';

// function decrypt(text: string, key = 'mic-current-user') {
//   const iv = Buffer.from(
//     Buffer.from([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]).toString(
//       'hex',
//     ),
//     'hex',
//   );
//   const encryptedText = Buffer.from(text, 'hex');
//   const decipher = crypto.createDecipheriv('aes-128-cbc', Buffer.from(key), iv);
//   let decrypted = decipher.update(encryptedText);
//   decrypted = Buffer.concat([decrypted, decipher.final()]);
//   return decrypted.toString();
// }

// console.log(decrypt('60e86cd1eb1dc3fe5b630b92b6b27d72daec60ec032e6fb8bc6c61470ca020a6', 'BYHDaz3gV7lnn97R'));