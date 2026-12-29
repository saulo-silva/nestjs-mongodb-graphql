import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Lesson } from './lesson.entity';
import { MongoRepository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { CreateLessonInput } from './lesson.input';
import { UpdateLessonInput } from './update-lesson.input';
import { StudentService } from '../student/student.service';

@Injectable()
export class LessonService {
  constructor(
    @InjectRepository(Lesson) private lessonRepository: MongoRepository<Lesson>,
    private studentService: StudentService,
  ) {}

  async getLesson(id: string): Promise<Lesson> {
    return this.lessonRepository.findOneBy({ id });
  }

  async getLessons(): Promise<Lesson[]> {
    return this.lessonRepository.find();
  }

  async createLesson(createLessonInput: CreateLessonInput): Promise<Lesson> {
    const { name, startDate, endDate, students } = createLessonInput;

    await this.studentService.assertStudentsExist(students);

    const lesson = this.lessonRepository.create({
      id: randomUUID(),
      name,
      startDate,
      endDate,
      students: [...new Set(students)],
      archived: false,
    });

    return this.lessonRepository.save(lesson);
  }

  async assignStudentsToLesson(
    lessonId: string,
    studentIds: string[],
  ): Promise<Lesson> {
    await this.studentService.assertStudentsExist(studentIds);
    // $addToSet é atômico: matrículas simultâneas não se sobrescrevem.
    const { matchedCount } = await this.lessonRepository.updateOne(
      { id: lessonId, archived: { $ne: true } },
      { $addToSet: { students: { $each: studentIds } } } as never,
    );
    const lesson = await this.getLesson(lessonId);
    if (!lesson) throw new NotFoundException('Aula não encontrada');
    if (!matchedCount) {
      throw new BadRequestException('Aula arquivada não aceita matrículas');
    }
    return lesson;
  }

  async updateLesson({
    id,
    name,
    startDate,
    endDate,
    enroll,
    unenroll,
  }: UpdateLessonInput): Promise<Lesson> {
    // Primeiro, porque pode ser recusado: um erro aqui não deixa nada pela metade.
    if (enroll.length) await this.assignStudentsToLesson(id, enroll);
    return this.applyUpdate(id, {
      $set: { name, startDate, endDate },
      $pull: { students: { $in: unenroll } },
    });
  }

  setArchived(id: string, archived: boolean): Promise<Lesson> {
    return this.applyUpdate(id, { $set: { archived } });
  }

  async deleteLesson(id: string): Promise<boolean> {
    // As matrículas ficam na própria aula, então somem junto com ela.
    const { deletedCount } = await this.lessonRepository.deleteOne({ id });
    if (!deletedCount) throw new NotFoundException('Aula não encontrada');
    return true;
  }

  // Atômico: save() recriaria uma aula excluída e sobrescreveria matrículas.
  private async applyUpdate(id: string, update: object): Promise<Lesson> {
    await this.lessonRepository.updateOne({ id }, update as never);
    const lesson = await this.getLesson(id);
    if (!lesson) throw new NotFoundException('Aula não encontrada');
    return lesson;
  }
}
