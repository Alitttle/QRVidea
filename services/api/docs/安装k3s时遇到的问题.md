好的，以下是整个部署过程中遇到的所有**坑点汇总**，以及对应的**解决方案**，可以直接写进私有化安装包的兼容逻辑里。

---

## 一、K3s 部署坑点

### 坑点 1：SELinux 依赖缺失


| 项目       | 内容                                                                                         |
| -------- | ------------------------------------------------------------------------------------------ |
| **现象**   | `nothing provides container-selinux >= 3:2.191.0-1 needed by k3s-selinux-1.6-1.el9.noarch` |
| **根因**   | TencentOS 3.1 的软件源中没有提供 K3s 所需的 `container-selinux` 版本                                     |
| **影响系统** | TencentOS Server 3.1、CentOS 7/8、RHEL 7/8 等                                                 |
| **解决**   | 安装时跳过 SELinux RPM：`INSTALL_K3S_SKIP_SELINUX_RPM=true`                                      |
| **脚本兼容** | `bash curl -sfL https://get.k3s.io | INSTALL_K3S_SKIP_SELINUX_RPM=true sh -`               |


---

### 坑点 2：cgroup v2 兼容性（最严重）


| 项目       | 内容                                                                                                                                                                                                                                                                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **现象**   | `kubelet is configured to not run on a host using cgroup v1` 或 `parseUint64String: Failed to parse int "100000 0"`                                                                                                                                                                                                                                                                      |
| **根因**   | K3s v1.36+ 强制要求 cgroup v2；但 TencentOS 3.1 的 systemd 在 cgroup v2 模式下写入 `cpu.max` 文件格式错误（`max 100000 0` 多了一个 `0`），导致 kubelet 解析失败                                                                                                                                                                                                                                                         |
| **影响系统** | **TencentOS Server 3.1**（核心坑点）                                                                                                                                                                                                                                                                                                                                                          |
| **解决**   | **回退到 cgroup v1 + 使用 K3s v1.27**（最后一个支持 cgroup v1 的稳定版）                                                                                                                                                                                                                                                                                                                                 |
| **脚本兼容** | `bash # 检测 cgroup 版本 CGROUP=$(stat -fc %T /sys/fs/cgroup) if [ "$CGROUP" == "cgroup2fs" ]; then echo "TencentOS 3.1 detected with cgroup v2, switching to cgroup v1..." grubby --update-kernel=ALL --remove-args="systemd.unified_cgroup_hierarchy" echo "System will reboot. Please run install again after reboot." reboot exit 0 fi # 锁定 K3s 版本 INSTALL_K3S_VERSION="v1.27.16+k3s1"` |


---



### 坑点 3：TKE 节点混跑冲突


| 项目       | 内容                                                                                                                                                                                                                                                                                                                                                |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **现象**   | 安装 K3s 后，原有 Nginx 业务访问变成 404，网络失效                                                                                                                                                                                                                                                                                                                 |
| **根因**   | 腾讯云服务器的"测试机"默认已加入 TKE（腾讯云 Kubernetes）集群，上面跑了 TKE 的 kubelet、CNI（flannel/calico）、iptables 规则。K3s 再跑一套 CNI 和 iptables，导致网络冲突                                                                                                                                                                                                                         |
| **影响系统** | 所有腾讯云 CVM（默认预装 TKE agent）                                                                                                                                                                                                                                                                                                                         |
| **解决**   | **必须申请完全干净的机器**，或在安装前卸载 TKE                                                                                                                                                                                                                                                                                                                       |
| **脚本兼容** | `bash # 预检查：是否已有 K8s 组件 if pgrep -x "kubelet" > /dev/null; then echo "ERROR: Existing kubelet detected. This machine may be part of another Kubernetes cluster." echo "Please use a clean machine or uninstall existing K8s first." exit 1 fi if ip addr | grep -q "cni0|flannel|calico"; then echo "WARNING: Existing CNI network detected." fi` |


---



### 坑点 4：kubectl 默认连接到其他集群


| 项目       | 内容                                                                                                                                      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| **现象**   | `kubectl get nodes` 显示的是 TKE 节点，而不是刚装的 K3s                                                                                              |
| **根因**   | 机器上已有 `/root/.kube/config`（TKE 配置），kubectl 默认读取它                                                                                        |
| **解决**   | 显式指定 kubeconfig，或设置环境变量                                                                                                                 |
| **脚本兼容** | `bash # 安装后自动设置 export KUBECONFIG=/etc/rancher/k3s/k3s.yaml echo 'export KUBECONFIG=/etc/rancher/k3s/k3s.yaml' > /etc/profile.d/k3s.sh` |


---



### 坑点 5：防火墙/安全组阻断 6443


| 项目       | 内容                                                                                                                                                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **现象**   | `Connection refused` 或 `Connection timed out`                                                                                                                                                                                     |
| **根因**   | 系统防火墙或云平台安全组未放行 K3s 所需端口                                                                                                                                                                                                          |
| **解决**   | 放行端口：6443、10250、2379、2380、8472                                                                                                                                                                                                    |
| **脚本兼容** | `bash if command -v firewall-cmd &>/dev/null; then for port in 6443/tcp 10250/tcp 2379/tcp 2380/tcp 8472/udp; do firewall-cmd --permanent --add-port=$port 2>/dev/null || true done firewall-cmd --reload 2>/dev/null || true fi` |


---



## 二、RustFS 部署坑点

> 私有化用 `charts/rustfs`（Helm）部署，不是 Operator；下面几条是实机踩出来的。


### 坑点 6：多卷必须落在不同物理盘


| 项目       | 内容                                                                                       |
| -------- | ---------------------------------------------------------------------------------------- |
| **现象**   | 容器启动即 FATAL：`local erasure endpoints must use distinct physical disks`                   |
| **根因**   | RustFS 纠删码校验卷的物理设备（不是挂载路径）：同一块盘上挂多个卷会被判为同一 endpoint                                         |
| **解决**   | standalone 用**单卷** `/data`（SNSD）；distributed 每个 Pod 各挂自己的 PV/盘，安装手册标注「≥4 块独立物理盘」            |
| **脚本兼容** | `bash # 仅本地测试可临时绕过；交付默认值不得出现 RUSTFS_UNSAFE_BYPASS_DISK_CHECK=true export RUSTFS_VOLUMES=/data` |


---



### 坑点 7：健康检查端点与对象存储端点不同


| 项目       | 内容                                                                                       |
| -------- | ---------------------------------------------------------------------------------------- |
| **现象**   | 探针一直失败，Pod 反复重启（日志里服务其实是好的）                                                              |
| **根因**   | 健康端点不是对象存储 API 路径：S3 API 是 `GET :9000/health`，Console 是 `GET :9001/rustfs/console/health` |
| **解决**   | chart 默认 liveness `/health`、readiness `/health/ready`，都打 endpoint 端口 9000                |
| **脚本兼容** | `bash kubectl -n vod-private exec deploy/rustfs -- curl -fsS http://127.0.0.1:9000/health`  |


---



### 坑点 8：镜像拉取失败


| 项目       | 内容                                                                                  |
| -------- | ----------------------------------------------------------------------------------- |
| **现象**   | `ImagePullBackOff`                                                                  |
| **根因**   | 内网无法访问 Docker Hub，或 chart 里 image tag 未随离线包一起导入                                     |
| **解决**   | 用离线镜像包预加载 `rustfs/rustfs:1.0.1`（版本目录 `manifests/rustfs/versions/` 已钉 tag + digest） |
| **脚本兼容** | `bash # 离线安装时预加载镜像 k3s ctr images import rustfs-1.0.1.tar`                           |


---



### 坑点 9：S3 端点的 CORS 默认关闭


| 项目       | 内容                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| **现象**   | 管理端/观看页浏览器直传全部失败，Network 里看不到任何 `access-control-*` 响应头                                                     |
| **根因**   | S3 端点 CORS 默认空：未设 `RUSTFS_CORS_ALLOWED_ORIGINS` 时一个 CORS 头都不发                                                   |
| **解决**   | Compose 与 chart 都必须显式注入 `RUSTFS_CORS_ALLOWED_ORIGINS=*`，Console 侧同名变量 `RUSTFS_CONSOLE_CORS_ALLOWED_ORIGINS` |
| **脚本兼容** | `bash curl -s -D- -o /dev/null -H 'Origin: http://127.0.0.1:30081' http://127.0.0.1:30900/vod-material/ \| grep -i access-control` |


---



### 坑点 10：凭证与 Secret 命名（不再有 root 用户概念）


| 项目       | 内容                                                                                            |
| -------- | --------------------------------------------------------------------------------------------- |
| **现象**   | 应用侧 403（`SignatureDoesNotMatch`）或 Pod 起不来报 Secret 未找到                                              |
| **根因**   | RustFS 只有一对访问密钥：服务端与客户端同名 `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY`，Secret 名为 `rustfs-credentials` |
| **解决**   | 全链路统一这一套 env / Secret key，别再造 `ROOT_USER` 别名                                                   |
| **脚本兼容** | `bash kubectl -n vod-private create secret generic rustfs-credentials --from-literal=RUSTFS_ACCESS_KEY="..." --from-literal=RUSTFS_SECRET_KEY="..."` |


---



## 三、环境兼容性矩阵（给客户参考）


| 客户系统                     | K3s 版本            | cgroup | SELinux | 备注              |
| ------------------------ | ----------------- | ------ | ------- | --------------- |
| **TencentOS Server 3.1** | **v1.27.16+k3s1** | **v1** | 关闭      | 核心坑点，必须锁定版本     |
| TencentOS Server 4.x+    | 需测试               | v2     | 需测试     | 可能已修复           |
| CentOS 7 / RHEL 7        | v1.27.16+k3s1     | v1     | 关闭      | 同 TencentOS 3.1 |
| CentOS 8 Stream / RHEL 8 | v1.28+            | v2     | 可配置     | 较新，兼容性较好        |
| Ubuntu 20.04+            | v1.30+            | v2     | 无       | 原生支持，最稳定        |
| 麒麟 / 统信 UOS              | 需个案测试             | 未知     | 未知      | 必须充分测试          |


---



## 四、完整安装脚本框架（可直接使用）

```bash
#!/bin/bash
set -e

K3S_VERSION="v1.27.16+k3s1"
RUSTFS_VERSION="rustfs/rustfs:1.0.1"

echo "=== 环境预检查 ==="

# 1. 检查 root
[ "$EUID" -ne 0 ] && { echo "请使用 root 用户运行"; exit 1; }

# 2. 检查内存
MEM=$(free -m | awk '/^Mem:/{print $2}')
[ "$MEM" -lt 2048 ] && { echo "内存不足 2G"; exit 1; }

# 3. 检查是否已有 K8s
if pgrep -x "kubelet" > /dev/null; then
    echo "ERROR: 检测到已有 kubelet，这台机器可能是 TKE 节点"
    echo "请申请干净的机器，或联系运维卸载 TKE"
    exit 1
fi

# 4. 检查 cgroup
CGROUP=$(stat -fc %T /sys/fs/cgroup)
if [ "$CGROUP" == "cgroup2fs" ]; then
    echo "检测到 cgroup v2，正在切换到 v1..."
    grubby --update-kernel=ALL --remove-args="systemd.unified_cgroup_hierarchy"
    echo "系统将在 5 秒后重启，请重新运行此脚本"
    sleep 5
    reboot
    exit 0
fi

# 5. 防火墙放行
if command -v firewall-cmd &>/dev/null; then
    for port in 6443/tcp 10250/tcp 2379/tcp 2380/tcp 8472/udp; do
        firewall-cmd --permanent --add-port=$port 2>/dev/null || true
    done
    firewall-cmd --reload 2>/dev/null || true
fi

echo "=== 安装 K3s ==="
curl -sfL https://get.k3s.io | \
    INSTALL_K3S_VERSION="$K3S_VERSION" \
    INSTALL_K3S_SKIP_SELINUX_RPM=true \
    sh -

echo "export KUBECONFIG=/etc/rancher/k3s/k3s.yaml" > /etc/profile.d/k3s.sh
export KUBECONFIG=/etc/rancher/k3s/k3s.yaml

echo "=== 验证 K3s ==="
kubectl get nodes

echo "=== K3s 安装完成 ==="
echo "Node Token: $(cat /var/lib/rancher/k3s/server/node-token)"
```

---



## 五、关键教训


| 教训                       | 说明                                 |
| ------------------------ | ---------------------------------- |
| **不要假设"测试机"是干净的**        | 腾讯云默认预装 TKE，必须预检查                  |
| **锁定 K3s 版本**            | 不要追最新版，v1.27 是 TencentOS 3.1 的安全选择 |
| **cgroup v1/v2 是核心兼容性点** | 国产/企业 Linux 尤其要注意                  |
| **Operator 版本变化快**       | 本仓库改用官方 `rustfs/helm` chart；chart 升级要同步重跑 `scripts/detect-rustfs-version.sh` 的版本目录 |
| **离线安装包是必须的**            | 客户环境通常无外网                          |


---

这份总结可以直接作为你们**私有化安装包的开发文档**和**客户部署手册**的基础。