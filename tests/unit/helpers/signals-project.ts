import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SHARED_BLOCK = `export function summarizeInvoice(amounts: number[]): number {
  let runningInvoiceTotal = 0;
  for (const currentAmount of amounts) {
    runningInvoiceTotal = runningInvoiceTotal + currentAmount;
  }
  return runningInvoiceTotal;
}
`;

const FILES: Record<string, string> = {
  'src/billing/billing.controller.ts': `import { BillingService } from './billing.service';
import { PlanRepository } from './repositories/plan.repository';

@Controller('billing')
export class BillingController {
  constructor(
    private readonly billing: BillingService,
    private readonly plans: PlanRepository,
  ) {}

  @Get()
  list() {
    return this.billing.price(this.plans.find(), 1, true);
  }
}
`,
  'src/billing/billing.service.ts': `import { PlanRepository } from './repositories/plan.repository';
import { rateFor } from './internal/rates';

export class BillingService {
  constructor(private readonly plans: PlanRepository) {}

  // Deliberately branchy so CRAP differs from complexity.
  price(plan: string, seats: number, annual: boolean): number {
    let total = 0;
    for (let seat = 0; seat < seats; seat += 1) {
      if (plan === 'pro' && annual) {
        total += rateFor(plan);
      } else if (plan === 'team' || seat > 10) {
        if (annual) {
          total += 2;
        } else {
          total += 3;
        }
      } else {
        while (total < 0) {
          total += 1;
        }
      }
    }
    return total;
  }
}

${SHARED_BLOCK}`,
  'src/billing/repositories/plan.repository.ts': `import { BillingService } from '../billing.service';

export class PlanRepository {
  owner?: BillingService;

  find(): string {
    return 'pro';
  }
}
`,
  'src/billing/internal/rates.ts': `export function rateFor(plan: string): number {
  return plan === 'pro' ? 10 : 5;
}
`,
  'src/users/users.service.ts': `import { rateFor } from '../billing/internal/rates';

export class UsersService {
  quote(plan: string): number {
    return rateFor(plan);
  }
}

${SHARED_BLOCK}`,
  'src/users/domain/user.ts': `import { UserStore } from '../infrastructure/user-store';

export function loadUser(store: UserStore, id: string): string | undefined {
  return id ? store.read(id) : undefined;
}
`,
  'src/users/infrastructure/user-store.ts': `export class UserStore {
  read(id: string): string {
    return id;
  }
}
`,
  'coverage/lcov.info': [
    'SF:src/billing/billing.service.ts',
    'LF:20',
    'LH:9',
    'BRF:12',
    'BRH:3',
    'end_of_record',
    'SF:src/billing/internal/rates.ts',
    'LF:3',
    'LH:3',
    'BRF:2',
    'BRH:1',
    'end_of_record',
    'SF:src/users/users.service.ts',
    'LF:8',
    'LH:4',
    'end_of_record',
    '',
  ].join('\n'),
};

/**
 * A non-git temp project with domains, layer violations, an import cycle,
 * duplicated blocks and LCOV data. The caller removes the directory.
 */
export function createSignalsProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-health-signals-'));
  for (const [name, content] of Object.entries(FILES)) {
    const target = path.join(dir, name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  return dir;
}
