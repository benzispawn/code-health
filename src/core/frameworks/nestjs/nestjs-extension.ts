import type { FileModel } from '../../../contracts/file-model';
import type {
  FrameworkExtension,
  FrameworkFacts,
} from '../../../contracts/framework-extension';

const HTTP_ROUTE_DECORATORS = new Set([
  'Get',
  'Post',
  'Put',
  'Patch',
  'Delete',
  'Options',
  'Head',
  'All',
]);

export const nestjsExtension: FrameworkExtension = {
  id: 'nestjs',
  languages: ['typescript'],
  analyze: analyzeNestjsModel,
};

function analyzeNestjsModel(model: FileModel): FrameworkFacts {
  return {
    controllerCount: model.classes.filter((item) =>
      item.decorators.includes('Controller'),
    ).length,
    endpointCount: model.functions.filter((item) =>
      item.decorators.some((decorator) => HTTP_ROUTE_DECORATORS.has(decorator)),
    ).length,
  };
}
