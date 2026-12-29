import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Lesson } from './lesson.entity';
import { MongoRepository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { CreateLessonInput } from './lesson.input';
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
    });

    return this.lessonRepository.save(lesson);
  }

  async assignStudentsToLesson(
    lessonId: string,
    studentIds: string[],
  ): Promise<Lesson> {
    await this.studentService.assertStudentsExist(studentIds);
    // $addToSet é atômico: matrículas simultâneas não se sobrescrevem.
    await this.lessonRepository.updateOne({ id: lessonId }, {
      $addToSet: { students: { $each: studentIds } },
    } as never);
    const lesson = await this.getLesson(lessonId);
    if (!lesson) throw new NotFoundException('Aula não encontrada');
    return lesson;
  }
}
