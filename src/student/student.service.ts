import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { MongoRepository } from 'typeorm';
import { CreateStudentInput } from './create-student.input';
import { Student } from './student.entity';
import { UpdateStudentInput } from './update-student.input';
import { Lesson } from '../lesson/lesson.entity';

@Injectable()
export class StudentService {
  constructor(
    @InjectRepository(Student)
    private studentRepository: MongoRepository<Student>,
    @InjectRepository(Lesson)
    private lessonRepository: MongoRepository<Lesson>,
  ) {}

  async getStudent(id: string): Promise<Student> {
    return this.studentRepository.findOneBy({ id });
  }

  async getStudents(): Promise<Student[]> {
    return this.studentRepository.find();
  }

  async createStudent(
    createStudentInput: CreateStudentInput,
  ): Promise<Student> {
    const { firstName, lastName, enrollIn } = createStudentInput;

    // Antes de gravar: um erro aqui não deixa um aluno pela metade.
    await this.assertLessonsOpen(enrollIn);

    const student = this.studentRepository.create({
      id: randomUUID(),
      firstName,
      lastName,
    });

    await this.studentRepository.save(student);
    await this.enroll(student.id, enrollIn);
    return student;
  }

  async updateStudent({
    id,
    firstName,
    lastName,
    enrollIn,
    unenrollFrom,
  }: UpdateStudentInput): Promise<Student> {
    await this.assertLessonsOpen(enrollIn);
    // Atômico: save() recriaria um aluno excluído durante a edição.
    const { matchedCount } = await this.studentRepository.updateOne(
      { id },
      { $set: { firstName, lastName } },
    );
    if (!matchedCount) throw new NotFoundException('Aluno não encontrado');
    if (unenrollFrom.length) {
      await this.lessonRepository.updateMany(
        { id: { $in: unenrollFrom } },
        { $pull: { students: id } as never },
      );
    }
    await this.enroll(id, enrollIn);
    return this.studentRepository.create({ id, firstName, lastName });
  }

  async deleteStudent(id: string): Promise<boolean> {
    // Primeiro desmatricula, para nenhuma aula apontar para um aluno excluído.
    await this.lessonRepository.updateMany(
      { students: id },
      // Os tipos do TypeORM usam Document genérico, que rejeita $pull.
      { $pull: { students: id } as never },
    );
    const { deletedCount } = await this.studentRepository.deleteOne({ id });
    if (!deletedCount) throw new NotFoundException('Aluno não encontrado');
    return true;
  }

  async assertStudentsExist(studentIds: string[]): Promise<void> {
    const found = await this.getManyStudents(studentIds);
    if (found.length !== new Set(studentIds).size) {
      throw new BadRequestException('Aluno não encontrado');
    }
  }

  private async assertLessonsOpen(lessonIds: string[]): Promise<void> {
    if (!lessonIds.length) return;
    const open = await this.lessonRepository.find({
      where: { id: { $in: lessonIds }, archived: { $ne: true } },
    });
    if (open.length !== new Set(lessonIds).size) {
      throw new BadRequestException('Aula não encontrada ou arquivada');
    }
  }

  private async enroll(studentId: string, lessonIds: string[]): Promise<void> {
    if (!lessonIds.length) return;
    await this.lessonRepository.updateMany(
      { id: { $in: lessonIds }, archived: { $ne: true } },
      { $addToSet: { students: studentId } as never },
    );
  }

  async getManyStudents(studentIds: string[]): Promise<Student[]> {
    return this.studentRepository.find({
      where: {
        id: {
          $in: studentIds,
        },
      },
    });
  }
}
