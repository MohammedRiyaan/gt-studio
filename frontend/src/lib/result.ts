/** What a form's action on the server gives back. Empty when it worked, otherwise what happened and what to do. */
export type Result = {
  problem?: string;
  /** What was created, if the next page needs to know. */
  id?: string;
};
