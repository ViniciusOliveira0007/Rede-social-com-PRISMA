import express, { Request, Response } from 'express';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../public')));

// Tipos TypeScript
interface CreateUserData {
  name: string;
  email: string;
}

interface CreatePostData {
  title: string;
  content: string;
  authorId: number;
}

// Rota principal - página HTML
app.get('/', (req: Request, res: Response) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// API Routes

// Listar usuários
app.get('/api/users', async (req: Request, res: Response) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        posts: true
      }
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar usuários' });
  }
});

// Criar usuário
app.post('/api/users', async (req: Request<{}, any, CreateUserData>, res: Response) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Nome e email são obrigatórios' });
    }

    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Email inválido' });
    }

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: email.toLowerCase().trim()
      }
    });

    return res.status(201).json(user);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Listar posts
app.get('/api/posts', async (req: Request, res: Response) => {
  try {
    const posts = await prisma.post.findMany({
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });
    res.json(posts);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar posts' });
  }
});

// Criar post
app.post('/api/posts', async (req: Request<{}, any, CreatePostData>, res: Response) => {
  try {
    const { title, content, authorId } = req.body;

    if (!title || !content || !authorId) {
      return res.status(400).json({ error: 'Título, conteúdo e autor são obrigatórios' });
    }

    // Verificar se o usuário existe
    const userExists = await prisma.user.findUnique({
      where: { id: authorId }
    });

    if (!userExists) {
      return res.status(400).json({ error: 'Usuário não encontrado' });
    }

    const post = await prisma.post.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        authorId
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    return res.status(201).json(post);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao criar post' });
  }
});

// Deletar usuário
app.delete('/api/users/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id ?? '');

    if (isNaN(id)) {
      return res.status(400).json({ error: 'ID inválido' });
    }

    // Primeiro deletar os posts do usuário
    await prisma.post.deleteMany({
      where: { authorId: id }
    });

    // Depois deletar o usuário
    const deletedUser = await prisma.user.delete({
      where: { id }
    });

    if (!deletedUser) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    return res.json({ message: 'Usuário deletado com sucesso' });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    return res.status(500).json({ error: 'Erro ao deletar usuário' });
  }
});

// Servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
});

// Fechar conexão do Prisma ao encerrar o servidor
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});