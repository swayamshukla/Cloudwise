import { WorkloadForm } from "@/components/workload-form";
import { PageHeader } from "@/components/ui";

export default function NewWorkloadPage() {
  return (
    <div>
      <PageHeader
        title="New Workload"
        description="Configure your users, storage, egress, compliance requirements, and 24-hour traffic curve to generate recommendations, costs, and elasticity metrics."
      />
      <WorkloadForm />
    </div>
  );
}
