export const ORDER_LIFECYCLE_STAGES = [
  {
    step: 1,
    status: "PLACED",
    title: "Order received",
    description: "Your order has been received.",
  },
  {
    step: 2,
    status: "ACCEPTED",
    title: "Restaurant accepted",
    description: "Restaurant has accepted your order.",
  },
  {
    step: 3,
    status: "PREPARING",
    title: "Food preparation",
    description: "Your food is being prepared.",
  },
  {
    step: 4,
    status: "OUT_FOR_DELIVERY",
    title: "Rider on the way",
    description: "Rider is on the way with your order.",
  },
  {
    step: 5,
    status: "DELIVERED",
    title: "Order delivered",
    description: "Your order has been delivered.",
  },
] as const;

export type LifecycleOrderStatus =
  | (typeof ORDER_LIFECYCLE_STAGES)[number]["status"]
  | "CANCELLED";

export function getNextOrderStatus(
  currentStatus: string
): (typeof ORDER_LIFECYCLE_STAGES)[number]["status"] | null {
  const index = ORDER_LIFECYCLE_STAGES.findIndex(
    (stage) => stage.status === currentStatus
  );
  if (index === -1 || index >= ORDER_LIFECYCLE_STAGES.length - 1) {
    return null;
  }
  return ORDER_LIFECYCLE_STAGES[index + 1].status;
}

export function buildOrderLifecycle(status: string) {
  if (status === "CANCELLED") {
    return {
      label: "Order cancelled",
      message: "Your order has been cancelled.",
      currentStep: 0,
      totalSteps: ORDER_LIFECYCLE_STAGES.length,
      steps: ORDER_LIFECYCLE_STAGES.map((stage) => ({
        ...stage,
        completed: false,
        active: false,
      })),
    };
  }

  const activeIndex = ORDER_LIFECYCLE_STAGES.findIndex(
    (stage) => stage.status === status
  );
  const currentStage =
    activeIndex >= 0
      ? ORDER_LIFECYCLE_STAGES[activeIndex]
      : ORDER_LIFECYCLE_STAGES[0];

  return {
    label: currentStage.title,
    message: currentStage.description,
    currentStep: currentStage.step,
    totalSteps: ORDER_LIFECYCLE_STAGES.length,
    steps: ORDER_LIFECYCLE_STAGES.map((stage, idx) => ({
      ...stage,
      completed: activeIndex >= 0 ? idx < activeIndex || status === "DELIVERED" : false,
      active: idx === activeIndex,
    })),
  };
}
