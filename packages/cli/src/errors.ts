export type NocturneErrorCode =
  | 'usage'
  | 'config_invalid'
  | 'config_missing'
  | 'project_invalid'
  | 'project_missing'
  | 'card_missing'
  | 'card_duplicate'
  | 'snapshot_invalid'
  | 'snapshot_missing'
  | 'offline_no_snapshot'
  | 'branch_missing'
  | 'branch_invalid'
  | 'same_branch'
  | 'no_files'
  | 'repo_invalid'
  | 'token_missing'
  | 'write_failed'
  | 'check_failed'
  | 'api_error'
  | 'ref_conflict';

export class NocturneError extends Error {
  code: NocturneErrorCode;
  status?: number;
  detail?: string;

  constructor(code: NocturneErrorCode, message: string, status?: number, detail?: string) {
    super(message);
    this.name = 'NocturneError';
    this.code = code;
    if (status !== undefined) this.status = status;
    if (detail) this.detail = detail;
  }
}

export function errorMessage(error: unknown, token?: string): string {
  let message = error instanceof Error ? error.message : String(error);
  if (token) message = message.split(token).join('***');
  return message.replace(/\s+/g, ' ').trim().slice(0, 400);
}
