export const referenceExtensions = ['pdf', 'docx', 'pptx', 'doc', 'ppt', 'xlsx', 'xls', 'csv', 'txt', 'md'];
export const referenceAccept = referenceExtensions.map(ext => '.' + ext).join(',');
export const maxReferenceBytes = 200 * 1024 * 1024;
