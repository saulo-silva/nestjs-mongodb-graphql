import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, MongoRepository } from 'typeorm';
import { AppModule } from './../src/app.module';
import { configureApp } from './../src/app.setup';
import { Lesson } from './../src/lesson/lesson.entity';
import { LessonService } from './../src/lesson/lesson.service';
import { Student } from './../src/student/student.entity';
import { StudentService } from './../src/student/student.service';

// Banco separado: os testes não tocam nos dados de desenvolvimento.
Object.assign(process.env, {
  ADMIN_USER: 'tester',
  ADMIN_PASSWORD: 'senha-de-teste-123',
  JWT_SECRET: 'segredo-somente-para-testes-0123456789',
  MONGODB_URI: 'mongodb://127.0.0.1/school_e2e',
});

async function createApp(): Promise<NestExpressApplication> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleFixture.createNestApplication<NestExpressApplication>();
  configureApp(app);
  return app.init();
}

describe('Segurança e tela (e2e)', () => {
  let app: NestExpressApplication;
  const query = { query: '{ students { id } }' };
  const login = (password: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'tester', password });

  // O agent guarda o cookie de sessão entre as requisições.
  const session = async () => {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/auth/login')
      .send({ username: 'tester', password: 'senha-de-teste-123' })
      .expect(204);
    return agent;
  };

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    // Apaga só o school_e2e, definido acima.
    await app.get(DataSource).dropDatabase();
    await app.close();
  });

  it('serve a tela com headers de segurança', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.text).toContain('<div id="app">');
    expect(res.headers['content-security-policy']).toContain("'self'");
  });

  it('bloqueia o GraphQL sem sessão e com token inválido', async () => {
    for (const cookie of ['', 'session=abc.def.ghi']) {
      const res = await request(app.getHttpServer())
        .post('/graphql')
        .set('Cookie', cookie)
        .send(query);
      expect(res.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    }
  });

  it('rejeita senha errada e campos extras', async () => {
    await login('errada').expect(401);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'tester', password: 'x', admin: true })
      .expect(400);
  });

  it('libera o GraphQL após o login', async () => {
    const res = await login('senha-de-teste-123').expect(204);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);

    const agent = await session();
    const data = await agent.post('/graphql').send(query).expect(200);
    expect(data.body.errors).toBeUndefined();
  });

  it('edita e exclui um aluno, removendo a matrícula', async () => {
    const agent = await session();
    const gql = async (query: string) =>
      (await agent.post('/graphql').send({ query })).body;

    const created = await gql(
      `mutation { createStudent(createStudentInput: { firstName: "Teste", lastName: "Antigo" }) { id } }`,
    );
    const { id } = created.data.createStudent;
    const lesson = await gql(
      `mutation { createLesson(createLessonInput: { name: "e2e", startDate: "2027-01-01T10:00:00Z", endDate: "2027-01-01T11:00:00Z", students: ["${id}"] }) { id } }`,
    );

    const updated = await gql(
      `mutation { updateStudent(updateStudentInput: { id: "${id}", firstName: "Teste", lastName: "Novo" }) { lastName } }`,
    );
    expect(updated.data.updateStudent.lastName).toBe('Novo');

    const deleted = await gql(`mutation { deleteStudent(id: "${id}") }`);
    expect(deleted.data.deleteStudent).toBe(true);

    const after = await gql(
      `{ lesson(id: "${lesson.data.createLesson.id}") { students { id } } }`,
    );
    expect(after.data.lesson.students).toEqual([]);

    const missing = await gql(`mutation { deleteStudent(id: "${id}") }`);
    expect(missing.errors[0].message).toBe('Aluno não encontrado');
  });

  it('não recria um aluno excluído durante a edição', async () => {
    const service = app.get(StudentService);
    const repository = app.get<MongoRepository<Student>>(
      getRepositoryToken(Student),
    );
    const { id } = await service.createStudent({
      firstName: 'Corrida',
      lastName: 'e2e',
      enrollIn: [],
    });

    // Outra aba exclui o aluno imediatamente antes de a edição ser gravada.
    for (const method of ['save', 'updateOne'] as const) {
      const write = repository[method].bind(repository) as (
        ...args: unknown[]
      ) => Promise<unknown>;
      jest
        .spyOn(repository, method)
        .mockImplementation(async (...args: unknown[]) => {
          await repository.deleteOne({ id });
          return write(...args) as never;
        });
    }
    try {
      await service
        .updateStudent({
          id,
          firstName: 'Corrida',
          lastName: 'Nova',
          enrollIn: [],
          unenrollFrom: [],
        })
        .catch(() => undefined);
    } finally {
      jest.restoreAllMocks();
    }

    expect(await service.getStudent(id)).toBeNull();
  });

  it('avisa quando uma aula é arquivada durante a matrícula', async () => {
    const service = app.get(StudentService);
    const lessons = app.get<MongoRepository<Lesson>>(
      getRepositoryToken(Lesson),
    );
    const lessonService = app.get(LessonService);
    const [open, closing] = await Promise.all(
      ['Aberta', 'Arquivada'].map(name =>
        lessonService.createLesson({
          name,
          startDate: '2027-01-01T10:00:00Z',
          endDate: '2027-01-01T11:00:00Z',
          students: [],
        }),
      ),
    );
    const enrolled = async () =>
      (await lessonService.getLesson(open.id)).students;
    const input = {
      firstName: 'Matrícula',
      lastName: 'e2e',
      enrollIn: [open.id, closing.id],
    };
    // Outra aba arquiva a aula depois da validação, antes da matrícula.
    const raceArchive = () => {
      const write = lessons.updateMany.bind(lessons) as (
        ...args: unknown[]
      ) => Promise<unknown>;
      jest
        .spyOn(lessons, 'updateMany')
        .mockImplementation(async (...args: unknown[]) => {
          await lessonService.setArchived(closing.id, true);
          return write(...args) as never;
        });
    };

    const before = (await service.getStudents()).length;
    try {
      raceArchive();
      await expect(service.createStudent(input)).rejects.toThrow(
        'O aluno não foi cadastrado',
      );
    } finally {
      jest.restoreAllMocks();
    }
    expect(await service.getStudents()).toHaveLength(before);
    expect(await enrolled()).toEqual([]);

    await lessonService.setArchived(closing.id, false);
    const { id } = await service.createStudent({ ...input, enrollIn: [] });
    try {
      raceArchive();
      await expect(
        service.updateStudent({
          ...input,
          id,
          lastName: 'Nova',
          unenrollFrom: [],
        }),
      ).rejects.toThrow('As outras alterações foram salvas');
    } finally {
      jest.restoreAllMocks();
    }
    expect((await service.getStudent(id)).lastName).toBe('Nova');
    expect(await enrolled()).toEqual([id]);
  });

  it('valida matrículas, sem duplicar nem sobrescrever', async () => {
    const agent = await session();
    const gql = async (query: string) =>
      (await agent.post('/graphql').send({ query })).body;
    const student = async (name: string): Promise<string> =>
      (
        await gql(
          `mutation { createStudent(createStudentInput: { firstName: "${name}", lastName: "e2e" }) { id } }`,
        )
      ).data.createStudent.id;
    const create = (ids: string[]) =>
      gql(
        `mutation { createLesson(createLessonInput: { name: "e2e", startDate: "2027-01-01T10:00:00Z", endDate: "2027-01-01T11:00:00Z", students: ${JSON.stringify(ids)} }) { id students { id } } }`,
      );
    const assign = (lessonId: string, id: string) =>
      gql(
        `mutation { assignStudentsToLesson(assignStudentsToLessonInput: { lessonId: "${lessonId}", studentIds: ["${id}"] }) { id } }`,
      );

    const [first, second, third] = await Promise.all(
      ['A', 'B', 'C'].map(student),
    );
    const unknown = '00000000-0000-4000-8000-000000000000';

    const lesson = (await create([first, first])).data.createLesson;
    expect(lesson.students).toEqual([{ id: first }]);

    expect((await create([unknown])).errors[0].message).toBe(
      'Aluno não encontrado',
    );
    expect((await assign(lesson.id, unknown)).errors[0].message).toBe(
      'Aluno não encontrado',
    );
    expect((await assign(unknown, first)).errors[0].message).toBe(
      'Aula não encontrada',
    );

    await Promise.all([assign(lesson.id, second), assign(lesson.id, third)]);
    await assign(lesson.id, second);
    const after = await gql(
      `{ lesson(id: "${lesson.id}") { students { id } } }`,
    );
    expect(after.data.lesson.students.map(s => s.id).sort()).toEqual(
      [first, second, third].sort(),
    );
  });

  it('edita, arquiva e exclui uma aula, preservando as matrículas', async () => {
    const agent = await session();
    const gql = async (query: string) =>
      (await agent.post('/graphql').send({ query })).body;
    const dates =
      'startDate: "2027-01-01T10:00:00Z", endDate: "2027-01-01T11:00:00Z"';
    const { id } = (
      await gql(
        `mutation { createLesson(createLessonInput: { name: "Antiga", ${dates} }) { id } }`,
      )
    ).data.createLesson;
    const createStudent = (lessonId: string) =>
      gql(
        `mutation { createStudent(createStudentInput: { firstName: "Wizard", lastName: "e2e", enrollIn: ["${lessonId}"] }) { id } }`,
      );
    const archive = (archived: boolean) =>
      gql(
        `mutation { setLessonArchived(id: "${id}", archived: ${archived}) { archived } }`,
      );

    const student = (await createStudent(id)).data.createStudent;
    const updated = await gql(
      `mutation { updateLesson(updateLessonInput: { id: "${id}", name: "Nova", ${dates} }) { name archived students { id } } }`,
    );
    expect(updated.data.updateLesson).toEqual({
      name: 'Nova',
      archived: false,
      students: [{ id: student.id }],
    });

    expect((await archive(true)).data.setLessonArchived.archived).toBe(true);
    const before = (await gql('{ students { id } }')).data.students.length;
    expect((await createStudent(id)).errors[0].message).toBe(
      'Aula não encontrada ou arquivada',
    );
    // A matrícula recusada não deixa um aluno pela metade.
    expect((await gql('{ students { id } }')).data.students).toHaveLength(
      before,
    );
    const assigned = await gql(
      `mutation { assignStudentsToLesson(assignStudentsToLessonInput: { lessonId: "${id}", studentIds: ["${student.id}"] }) { id } }`,
    );
    expect(assigned.errors[0].message).toBe(
      'Aula arquivada não aceita matrículas',
    );
    expect((await archive(false)).data.setLessonArchived.archived).toBe(false);

    const remove = () => gql(`mutation { deleteLesson(id: "${id}") }`);
    expect((await remove()).data.deleteLesson).toBe(true);
    expect((await remove()).errors[0].message).toBe('Aula não encontrada');
    expect((await archive(true)).errors[0].message).toBe('Aula não encontrada');
  });

  it('altera as matrículas ao editar o aluno', async () => {
    const agent = await session();
    const gql = async (query: string) =>
      (await agent.post('/graphql').send({ query })).body;
    const lesson = async (name: string): Promise<string> =>
      (
        await gql(
          `mutation { createLesson(createLessonInput: { name: "${name}", startDate: "2027-01-01T10:00:00Z", endDate: "2027-01-01T11:00:00Z" }) { id } }`,
        )
      ).data.createLesson.id;
    const [left, kept, joined] = await Promise.all(['A', 'B', 'C'].map(lesson));
    const { id } = (
      await gql(
        `mutation { createStudent(createStudentInput: { firstName: "Troca", lastName: "e2e", enrollIn: ["${left}", "${kept}"] }) { id } }`,
      )
    ).data.createStudent;

    await gql(
      `mutation { updateStudent(updateStudentInput: { id: "${id}", firstName: "Troca", lastName: "e2e", enrollIn: ["${joined}"], unenrollFrom: ["${left}"] }) { id } }`,
    );
    const { lessons } = (await gql('{ lessons { id students { id } } }')).data;
    const enrolled = lessons
      .filter(l => l.students.some(s => s.id === id))
      .map(l => l.id);
    expect(enrolled.sort()).toEqual([kept, joined].sort());
  });

  it('altera os alunos ao editar a aula', async () => {
    const agent = await session();
    const gql = async (query: string) =>
      (await agent.post('/graphql').send({ query })).body;
    const student = async (name: string): Promise<string> =>
      (
        await gql(
          `mutation { createStudent(createStudentInput: { firstName: "${name}", lastName: "e2e" }) { id } }`,
        )
      ).data.createStudent.id;
    const [left, kept, joined] = await Promise.all(
      ['A', 'B', 'C'].map(student),
    );
    const dates =
      'startDate: "2027-01-01T10:00:00Z", endDate: "2027-04-01T11:00:00Z"';
    const { id } = (
      await gql(
        `mutation { createLesson(createLessonInput: { name: "Troca", ${dates}, students: ["${left}", "${kept}"] }) { id } }`,
      )
    ).data.createLesson;
    const update = (name: string, enroll: string) =>
      gql(
        `mutation { updateLesson(updateLessonInput: { id: "${id}", name: "${name}", ${dates}, enroll: ["${enroll}"], unenroll: ["${left}"] }) { students { id } } }`,
      );

    const refused = await update(
      'Recusada',
      '00000000-0000-4000-8000-000000000000',
    );
    expect(refused.errors[0].message).toBe('Aluno não encontrado');
    const untouched = await gql(
      `{ lesson(id: "${id}") { name students { id } } }`,
    );
    expect(untouched.data.lesson.name).toBe('Troca');
    expect(untouched.data.lesson.students).toHaveLength(2);

    const updated = await update('Troca', joined);
    expect(updated.data.updateLesson.students.map(s => s.id).sort()).toEqual(
      [kept, joined].sort(),
    );
  });

  it('limita tentativas de login', async () => {
    let status = 0;
    for (let i = 0; i < 11 && status !== 429; i++) {
      status = (await login('errada')).status;
    }
    expect(status).toBe(429);
  });
});

describe('Configuração de produção (e2e)', () => {
  const original = { ...process.env };
  let app: NestExpressApplication;

  beforeAll(async () => {
    Object.assign(process.env, { NODE_ENV: 'production', TRUST_PROXY: '1' });
    app = await createApp();
  });

  afterAll(async () => {
    process.env = original;
    await app.close();
  });

  const login = (ip: string, password = 'senha-de-teste-123') =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ username: 'tester', password });

  it('limita o login por cliente, não por proxy', async () => {
    for (let i = 0; i < 10; i++) await login('203.0.113.1', 'errada');
    await login('203.0.113.1').expect(429);
    await login('203.0.113.2').expect(204);
  });

  it('não sugere nomes do schema a quem não fez login', async () => {
    const res = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ studens { id } }' })
      .expect(400);
    expect(res.text).toContain('studens');
    expect(res.text).not.toContain('Did you mean');
  });

  it.each([
    ['ADMIN_USER', 'outro-usuario'],
    ['ADMIN_PASSWORD', 'outra-senha-de-teste'],
  ])('encerra as sessões ao trocar %s', async (name, value) => {
    const res = await login('203.0.113.3').expect(204);
    const cookie = res.headers['set-cookie'][0].split(';')[0];
    const me = () =>
      request(app.getHttpServer()).get('/auth/me').set('Cookie', cookie);
    await me().expect(200);

    const previous = process.env[name];
    process.env[name] = value;
    try {
      await me().expect(401);
    } finally {
      process.env[name] = previous;
    }
  });
});
