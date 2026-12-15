import { checkAttachmentTree } from '../src/lib/attachment-files.mjs';

console.log('[attachments] Checked ' + await checkAttachmentTree(process.cwd()) + ' public downloads');
