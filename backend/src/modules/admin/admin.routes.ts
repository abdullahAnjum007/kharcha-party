import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import type { Services } from '../routes.types.js';
import { adminPageHtml } from './admin.page.js';

const groupParamsSchema = z.object({ groupId: z.string().uuid() });
const bulkDeleteSchema = z.object({ groupIds: z.array(z.string().uuid()).min(1).max(200) });

/**
 * Local dev/debug tooling only — no auth, not meant to be exposed outside a dev machine.
 * Lets you see every group/member/expense that's accumulated in the SQLite file and clean it up.
 */
export async function registerAdminRoutes(app: FastifyInstance, services: Services) {
  app.get('/admin', async (_request, reply) => {
    reply.type('text/html').send(adminPageHtml);
  });

  app.get('/api/v1/admin/groups', async () => {
    const groups = services.repository.listAllGroupsWithCounts();
    return {
      data: {
        groups: groups.map((group) => ({
          id: group.id,
          name: group.name,
          code: group.code,
          status: group.status,
          leaderName: group.leader_name,
          memberCount: group.member_count,
          expenseCount: group.expense_count,
          budgetMode: group.budget_mode,
          budgetStatus: group.budget_status,
          createdAt: group.created_at,
          updatedAt: group.updated_at,
        })),
      },
    };
  });

  app.get('/api/v1/admin/groups/:groupId', async (request) => {
    const { groupId } = groupParamsSchema.parse(request.params);
    const group = services.repository.getGroup(groupId);
    if (!group) throw notFound('Group nahi mila.');

    const members = services.repository.listMembers(groupId).map((member) => ({
      id: member.id,
      name: member.name,
      joined: Boolean(member.joined_at),
      joinedAt: member.joined_at,
      isLeader: member.id === group.leader_id,
    }));
    const expenses = services.expenses.list(groupId);

    return {
      data: {
        group: {
          id: group.id,
          name: group.name,
          code: group.code,
          status: group.status,
          budgetMode: group.budget_mode,
          budgetStatus: group.budget_status,
          individualBudget: group.individual_budget,
          createdAt: group.created_at,
          updatedAt: group.updated_at,
        },
        members,
        expenses,
      },
    };
  });

  app.delete('/api/v1/admin/groups/:groupId', async (request, reply) => {
    const { groupId } = groupParamsSchema.parse(request.params);
    services.repository.deleteGroup(groupId);
    return reply.code(204).send();
  });

  app.post('/api/v1/admin/groups/bulk-delete', async (request) => {
    const { groupIds } = bulkDeleteSchema.parse(request.body);
    for (const groupId of groupIds) services.repository.deleteGroup(groupId);
    return { data: { deleted: groupIds.length } };
  });
}
