export interface Student {
  id: string;
  firstName: string;
  lastName: string;
}

export interface Lesson {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  archived: boolean;
  students: Student[];
}

export interface DialogProps {
  onclose: () => void;
  onsaved: (message: string) => Promise<void>;
}

export interface Deletion {
  title: string;
  message: string;
  mutation: 'deleteStudent' | 'deleteLesson';
  id: string;
  done: string;
}

export type Dialog =
  | { type: 'student'; student?: Student }
  | ({ type: 'delete' } & Deletion)
  | { type: 'lesson'; lesson?: Lesson }
  | { type: 'archive'; lesson: Lesson }
  | { type: 'assign'; lesson: Lesson };
