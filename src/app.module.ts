import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { LessonModule } from './lesson/lesson.module';
import { Lesson } from './lesson/lesson.entity';
import { Student } from './student/student.entity';
import { StudentModule } from './student/student.module';
import { AuthModule } from './auth/auth.module';
import { isProduction } from './env';

@Module({
  imports: [
    // Factories: leem o ambiente só depois que o .env foi carregado.
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'mongodb',
        url: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1/school',
        synchronize: true,
        entities: [Lesson, Student],
      }),
    }),
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      useFactory: () => {
        const production = isProduction();
        return {
          autoSchemaFile: true,
          introspection: !production,
          playground: false,
          graphiql: !production,
          includeStacktraceInErrorResponses: !production,
          // Sem isto, as sugestões "Did you mean" revelam o schema sem login.
          hideSchemaDetailsFromClientErrors: production,
          csrfPrevention: true,
        };
      },
    }),
    AuthModule,
    LessonModule,
    StudentModule,
  ],
})
export class AppModule {}
