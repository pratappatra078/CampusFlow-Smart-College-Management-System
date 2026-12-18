import cluster from "node:cluster";
import os from "node:os";

const desiredWorkers = Number(
  process.env.WEB_CONCURRENCY || Math.min(os.availableParallelism(), 8)
);

if (cluster.isPrimary) {
  console.log(
    `CampusFlow primary PID ${process.pid} spawning ${desiredWorkers} worker processes...`
  );

  for (let i = 0; i < desiredWorkers; i++) {
    cluster.fork();
  }

  cluster.on("exit", (worker, code, signal) => {
    console.warn(
      `Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Restarting...`
    );
    cluster.fork();
  });
} else {
  await import("./index.js");
}
