import { InputType, Field, ID, OmitType } from '@nestjs/graphql';
import { IsUUID, ArrayMaxSize } from 'class-validator';
import { CreateLessonInput } from './lesson.input';

// Matrículas chegam como diferença (entrar/sair), não como lista completa:
// assim uma edição não desfaz matrículas feitas em outra aba.
@InputType()
export class UpdateLessonInput extends OmitType(CreateLessonInput, [
  'students',
] as const) {
  @IsUUID()
  @Field(type => ID)
  id: string;

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(() => [ID], {
    defaultValue: [],
    description: 'Alunos que serão matriculados',
  })
  enroll: string[];

  @IsUUID('4', { each: true })
  @ArrayMaxSize(200)
  @Field(() => [ID], {
    defaultValue: [],
    description: 'Alunos que serão desmatriculados',
  })
  unenroll: string[];
}
