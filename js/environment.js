/**
 * ============================================================================
 * 4. 3D WINTER ENVIRONMENT (Sky, Aurora, Moon, Mountains, Cabins, Trees, Lamps)
 * ============================================================================
 */
class WinterEnvironment {
    constructor(scene, sharedMaterials, isMobileDevice) {
        this.scene = scene;
        this.mats = sharedMaterials;
        this.isMobileDevice = isMobileDevice;

        this.sceneryObjects = [];
        this.lampPosts = [];
        this.cabinSlots = [];
        this.stagSlots = [];
        this.stagAgents = [];
        this.santaHouseTemplate = null;
        this.stagTemplate = null;
        this.stagClips = [];
        this.mountainLayers = [];
        this.activeLampLights = [];
        this.nearestLamps = [null, null, null, null];
        this.nearestDists = [Infinity, Infinity, Infinity, Infinity];
        this.sceneryCursorZ = 20;
        this.rowIndex = 0;

        this._initSharedAssets();
        this._buildSkyAndLighting();
        this._buildRunway();
        this._buildMountains();
        this._buildSnowLayers();
        this._buildLampLightPool();
        this._loadSantaHouseModel();
        if (window.winterLoader) {
            window.winterLoader.onReady(() => this._loadStagModel());
        } else {
            this._loadStagModel();
        }
    }

    _loadSantaHouseModel() {
        if (window.winterLoader) {
            window.winterLoader.registerTask('house_model', 'Loading environment', 20);
        }
        if (typeof THREE.FBXLoader !== 'function') {
            window.winterLoader?.completeTask('house_model');
            return;
        }
        const loader = new THREE.FBXLoader();
        const onHouseLoaded = (fbx) => {
                // Normalize scale & ground pivot to y = 0
                const box = new THREE.Box3().setFromObject(fbx);
                const size = new THREE.Vector3();
                box.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                const targetSize = 6.5;
                const scale = targetSize / maxDim;
                fbx.scale.setScalar(scale);

                fbx.updateMatrixWorld(true);
                const scaledBox = new THREE.Box3().setFromObject(fbx);
                const center = new THREE.Vector3();
                scaledBox.getCenter(center);
                fbx.position.set(-center.x, -scaledBox.min.y, -center.z);

                fbx.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = false;
                        child.receiveShadow = false;
                        const mats = Array.isArray(child.material) ? child.material : [child.material];
                        mats.forEach((m) => {
                            if (m && m.name && m.name.toLowerCase().includes('window')) {
                                m.emissive = new THREE.Color(0xfbbf24);
                                m.emissiveIntensity = 0.65;
                            }
                        });
                    }
                });

                const wrapper = new THREE.Group();
                wrapper.add(fbx);
                this.santaHouseTemplate = wrapper;
                this._applySantaHouseToSlots();
        };

        if (window.winterLoader) {
            window.winterLoader.loadAssetWithRetry({
                key: 'house_model',
                url: 'assets/santa_house/Stable.fbx',
                loader,
                estimatedBytes: 136620,
                allowFallback: true,
                onSuccess: onHouseLoaded
            });
        } else {
            loader.load('assets/santa_house/Stable.fbx', onHouseLoaded);
        }
    }

    _loadStagModel() {
        if (typeof THREE.FBXLoader !== 'function') return;
        const loader = new THREE.FBXLoader();
        loader.load(
            'assets/stag/Stag.fbx',
            (fbx) => {
                const box = new THREE.Box3().setFromObject(fbx);
                const size = new THREE.Vector3();
                box.getSize(size);
                const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                const targetSize = 2.65;
                fbx.scale.setScalar(targetSize / maxDim);

                fbx.updateMatrixWorld(true);
                const scaledBox = new THREE.Box3().setFromObject(fbx);
                const center = new THREE.Vector3();
                scaledBox.getCenter(center);
                fbx.position.set(-center.x, -scaledBox.min.y, -center.z);

                fbx.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });

                this.stagClips = fbx.animations || [];
                this.stagTemplate = fbx;
                this._applyStagToSlots();
            },
            undefined,
            () => {
                // Ignore if Stag.fbx cannot be loaded
            }
        );
    }

    _spawnRiggedStagInstance(slot) {
        if (!this.stagTemplate || slot.spawned) return;
        slot.spawned = true;

        const stag = (THREE.SkeletonUtils && typeof THREE.SkeletonUtils.clone === 'function')
            ? THREE.SkeletonUtils.clone(this.stagTemplate)
            : this.stagTemplate.clone();

        stag.position.copy(slot.position);
        stag.rotation.y = slot.rotationY;
        slot.rowGroup.add(stag);

        let mixer = null;
        if (this.stagClips.length > 0) {
            const preferred =
                this.stagClips.find(c => /walk|trot|run|gallop/i.test(c.name)) ||
                this.stagClips.find(c => /idle|eat|graze/i.test(c.name)) ||
                this.stagClips[0];
            mixer = new THREE.AnimationMixer(stag);
            const action = mixer.clipAction(preferred);
            action.play();
            action.time = Math.random() * (preferred.duration || 1);
            mixer.timeScale = 0.95 + Math.random() * 0.25;
        }

        const edgeX = 10.2 / 2 + 0.25;
        this.stagAgents.push({
            rowGroup: slot.rowGroup,
            mesh: stag,
            mixer,
            side: slot.side,
            minAbsX: edgeX + 3.2,
            maxAbsX: edgeX + 14.5,
            heading: slot.rotationY,
            walkSpeed: 1.4 + Math.random() * 0.8,
            turnRate: (Math.random() - 0.5) * 0.7,
            turnTimer: 1.5 + Math.random() * 2.5
        });
    }

    _applyStagToSlots() {
        if (!this.stagTemplate) return;
        for (let i = 0; i < this.stagSlots.length; i++) {
            this._spawnRiggedStagInstance(this.stagSlots[i]);
        }
    }

    _applySantaHouseToSlots() {
        if (!this.santaHouseTemplate) return;
        for (let i = 0; i < this.cabinSlots.length; i++) {
            const slot = this.cabinSlots[i];
            if (slot.replaced) continue;
            slot.replaced = true;
            const pos = slot.mesh.position.clone();
            slot.rowGroup.remove(slot.mesh);

            const house = this.santaHouseTemplate.clone();
            house.position.copy(pos);
            house.rotation.y = slot.side < 0 ? Math.PI / 2 : -Math.PI / 2;
            slot.rowGroup.add(house);
            slot.mesh = house;
        }
    }

    _initSharedAssets() {
        const barkMaps = PBRTextureFactory.createPineBarkMaps();
        const cabinWoodTex = PBRTextureFactory.createCabinWoodTexture();
        const windowGlowTex = PBRTextureFactory.createWindowGlowTexture();

        this.matPineBark = new THREE.MeshStandardMaterial({
            map: barkMaps.map,
            bumpMap: barkMaps.bumpMap,
            bumpScale: 0.08,
            roughness: 0.9
        });
        this.matPineNeedles = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.78 });
        this.matPineNeedlesAlt = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.76 });
        this.matTreeSnow = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            bumpMap: this.mats.sherpaBump,
            bumpScale: 0.04,
            roughness: 0.72
        });
        this.matCastIron = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 });
        this.matLanternGlass = new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.85,
            roughness: 0.2
        });
        this.matHalo = new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.18 });
        this.matCabinWall = new THREE.MeshStandardMaterial({ map: cabinWoodTex, roughness: 0.85 });
        this.matCabinRoof = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
        this.matWindowGlow = new THREE.MeshBasicMaterial({ map: windowGlowTex });
        this.matFestiveRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

        // Shared geometries for trees
        this.geoTrunk = new THREE.CylinderGeometry(0.26, 0.42, 1.6, 8);
        this.geoTier1 = new THREE.ConeGeometry(1.95, 2.4, 9);
        this.geoCap1 = new THREE.ConeGeometry(1.4, 1.05, 9);
        this.geoTier2 = new THREE.ConeGeometry(1.48, 2.05, 9);
        this.geoCap2 = new THREE.ConeGeometry(1.06, 0.9, 9);
        this.geoTier3 = new THREE.ConeGeometry(0.96, 1.65, 9);
        this.geoCap3 = new THREE.ConeGeometry(0.69, 0.72, 9);

        // Shared geometries for lampposts & fence
        this.geoPost = new THREE.CylinderGeometry(0.11, 0.11, 1.25, 10);
        this.geoFinial = new THREE.SphereGeometry(0.14, 10, 10);
        this.geoRail = new THREE.CylinderGeometry(0.05, 0.05, 5.2, 8);
        this.geoLampBase = new THREE.CylinderGeometry(0.18, 0.28, 0.6, 8);
        this.geoLampShaft = new THREE.CylinderGeometry(0.08, 0.14, 4.1, 8);
        this.geoLantern = new THREE.CylinderGeometry(0.3, 0.19, 0.58, 6);
        this.geoLampCap = new THREE.ConeGeometry(0.38, 0.36, 6);
        this.geoLampHalo = new THREE.SphereGeometry(0.95, 10, 10);

        // Shared geometries for cozy winter cabins
        this.geoCabinBody = new THREE.BoxGeometry(4.4, 2.8, 3.8);
        this.geoCabinRoof = new THREE.ConeGeometry(3.7, 2.1, 4);
        this.geoCabinChimney = new THREE.BoxGeometry(0.65, 1.6, 0.65);
        this.geoCabinWindow = new THREE.PlaneGeometry(0.95, 0.95);
        this.geoCabinDoor = new THREE.BoxGeometry(0.9, 1.5, 0.12);
    }

    _buildSkyAndLighting() {
        this.scene.background = new THREE.Color(0x061022);
        this.scene.fog = new THREE.FogExp2(0x09162e, 0.0112);

        // Twilight Hemisphere & Crisp Moonlight Directional Shadows
        const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.88);
        this.scene.add(hemiLight);

        this.moonLight = new THREE.DirectionalLight(0xe0f2fe, 1.08);
        this.moonLight.position.set(18, 32, 16);
        this.moonLight.castShadow = true;
        this.moonLight.shadow.mapSize.width = 1024;
        this.moonLight.shadow.mapSize.height = 1024;
        this.moonLight.shadow.camera.near = 5;
        this.moonLight.shadow.camera.far = 90;
        const shadowBounds = 24;
        this.moonLight.shadow.camera.left = -shadowBounds;
        this.moonLight.shadow.camera.right = shadowBounds;
        this.moonLight.shadow.camera.top = shadowBounds;
        this.moonLight.shadow.camera.bottom = -shadowBounds;
        this.moonLight.shadow.bias = -0.0005;
        this.scene.add(this.moonLight);

        // Warm Front Rim/Fill Light for Santa
        const warmKeyLight = new THREE.PointLight(0xffedd5, 0.72, 22);
        warmKeyLight.position.set(-2, 4.5, 6);
        this.scene.add(warmKeyLight);

        // Glowing Winter Moon + Soft Halo
        const moonGroup = new THREE.Group();
        moonGroup.position.set(-34, 42, -135);
        const moonDisc = new THREE.Mesh(
            new THREE.SphereGeometry(7.5, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xfef9c3, fog: false })
        );
        const moonGlow = new THREE.Mesh(
            new THREE.SphereGeometry(12.5, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.16, fog: false })
        );
        moonGroup.add(moonDisc, moonGlow);
        this.scene.add(moonGroup);

        // Subtle Aurora Borealis Ribbon
        const auroraGeo = new THREE.PlaneGeometry(180, 24, 24, 2);
        const pos = auroraGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            pos.setZ(i, Math.sin(x * 0.045) * 14);
        }
        auroraGeo.computeVertexNormals();
        this.auroraMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            fog: false
        });
        this.auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
        this.auroraMesh.position.set(10, 44, -145);
        this.auroraMesh.rotation.x = 0.25;
        this.scene.add(this.auroraMesh);

        // Starry Night Sky Dome
        const starCount = 700;
        const starGeo = new THREE.BufferGeometry();
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI * 0.45;
            const r = 165;
            starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
            starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 55;
        }
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        this.starMat = new THREE.PointsMaterial({ color: 0xfef08a, size: 0.85, transparent: true, opacity: 0.85 });
        this.starDome = new THREE.Points(starGeo, this.starMat);
        this.scene.add(this.starDome);
    }

    _buildRunway() {
        const TRACK_WIDTH = 10.2;
        const runwayMesh = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 280), this.mats.matRunwaySnow);
        runwayMesh.rotation.x = -Math.PI / 2;
        runwayMesh.position.z = -100;
        runwayMesh.receiveShadow = true;
        this.scene.add(runwayMesh);

        // Subtle Ice Track Lane Grooves
        const grooveMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.2, metalness: 0.2 });
        [-1.45, 1.45].forEach(lx => {
            const groove = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 280), grooveMat);
            groove.rotation.x = -Math.PI / 2;
            groove.position.set(lx, 0.012, -100);
            groove.receiveShadow = true;
            this.scene.add(groove);
        });

        // Road Edge Frost Curbs
        const curbMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
        [-1, 1].forEach(side => {
            const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 280), curbMat);
            curb.position.set(side * (TRACK_WIDTH / 2 + 0.15), 0.06, -100);
            curb.receiveShadow = true;
            this.scene.add(curb);

            const bank = new THREE.Mesh(new THREE.PlaneGeometry(110, 280), this.mats.matSideSnow);
            bank.rotation.x = -Math.PI / 2;
            bank.position.set(side * (TRACK_WIDTH / 2 + 55), 0.02, -100);
            bank.receiveShadow = true;
            this.scene.add(bank);
        });
    }

    _buildMountains() {
        const createMountainRange = (zDist, scaleY, colorHex, snowCapHex, count) => {
            const group = new THREE.Group();
            const rockMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.9, flatShading: true });
            const capMat = new THREE.MeshStandardMaterial({ color: snowCapHex, roughness: 0.7, flatShading: true });

            for (let i = 0; i < count; i++) {
                const x = (i - count / 2) * 26 + (Math.random() - 0.5) * 10;
                const radius = 16 + Math.random() * 12;
                const height = (22 + Math.random() * 18) * scaleY;

                const peak = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), rockMat);
                peak.position.set(x, height * 0.45, 0);
                peak.rotation.y = Math.random() * Math.PI;
                group.add(peak);

                const snowCap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.46, height * 0.46, 6), capMat);
                snowCap.position.set(x, height * 0.68, 0);
                snowCap.rotation.y = peak.rotation.y;
                group.add(snowCap);
            }
            group.position.z = zDist;
            this.scene.add(group);
            this.mountainLayers.push({ group, factor: zDist < -140 ? 0.04 : 0.09 });
        };
        createMountainRange(-125, 0.85, 0x1e3a5f, 0xcbd5e1, 12);
        createMountainRange(-165, 1.25, 0x132744, 0xe2e8f0, 14);
    }

    _buildSnowLayers() {
        const createSnowLayer = (count, size, opacity, spreadZ, fallSpeedBase) => {
            const geo = new THREE.BufferGeometry();
            const pos = new Float32Array(count * 3);
            const vels = new Float32Array(count);
            for (let i = 0; i < count; i++) {
                pos[i * 3] = (Math.random() - 0.5) * 58;
                pos[i * 3 + 1] = Math.random() * 28;
                pos[i * 3 + 2] = (Math.random() - 0.5) * spreadZ - 25;
                vels[i] = fallSpeedBase + Math.random() * 2.5;
            }
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            const mat = new THREE.PointsMaterial({
                color: 0xffffff,
                size,
                transparent: true,
                opacity
            });
            const points = new THREE.Points(geo, mat);
            this.scene.add(points);
            return { points, vels, count, activeCount: count, spreadZ };
        };

        this.snowMistLayer = createSnowLayer(this.isMobileDevice ? 420 : 720, 0.14, 0.55, 110, 1.8);
        this.snowFlakeLayer = createSnowLayer(this.isMobileDevice ? 240 : 420, 0.28, 0.88, 75, 3.6);
    }

    _buildLampLightPool() {
        for (let i = 0; i < 4; i++) {
            const pl = new THREE.PointLight(0xfbbf24, 1.35, 16, 1.8);
            this.scene.add(pl);
            this.activeLampLights.push(pl);
        }
    }

    _createPineTree(altColor) {
        const tree = new THREE.Group();
        const needleMat = altColor ? this.matPineNeedlesAlt : this.matPineNeedles;

        const trunk = new THREE.Mesh(this.geoTrunk, this.matPineBark);
        trunk.position.y = 0.8;
        trunk.castShadow = true;
        tree.add(trunk);

        const n1 = new THREE.Mesh(this.geoTier1, needleMat);
        n1.position.y = 2.25;
        n1.castShadow = true;
        const c1 = new THREE.Mesh(this.geoCap1, this.matTreeSnow);
        c1.position.y = 2.97;

        const n2 = new THREE.Mesh(this.geoTier2, needleMat);
        n2.position.y = 3.6;
        n2.castShadow = true;
        const c2 = new THREE.Mesh(this.geoCap2, this.matTreeSnow);
        c2.position.y = 4.22;

        const n3 = new THREE.Mesh(this.geoTier3, needleMat);
        n3.position.y = 4.75;
        n3.castShadow = true;
        const c3 = new THREE.Mesh(this.geoCap3, this.matTreeSnow);
        c3.position.y = 5.25;

        tree.add(n1, c1, n2, c2, n3, c3);
        return tree;
    }

    _createCozyCabin(side) {
        const cabin = new THREE.Group();

        const body = new THREE.Mesh(this.geoCabinBody, this.matCabinWall);
        body.position.y = 1.4;
        body.castShadow = true;
        cabin.add(body);

        const roof = new THREE.Mesh(this.geoCabinRoof, this.matCabinRoof);
        roof.position.y = 3.85;
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        cabin.add(roof);

        const chimney = new THREE.Mesh(this.geoCabinChimney, this.matFestiveRed);
        chimney.position.set(1.1, 4.1, -0.5);
        cabin.add(chimney);

        // Glowing windows facing the runway
        const faceSign = side < 0 ? 1 : -1;
        [-1.0, 1.0].forEach(wz => {
            const win = new THREE.Mesh(this.geoCabinWindow, this.matWindowGlow);
            win.position.set(faceSign * 2.22, 1.55, wz);
            win.rotation.y = faceSign * (Math.PI / 2);
            cabin.add(win);
        });

        const door = new THREE.Mesh(this.geoCabinDoor, this.matFestiveRed);
        door.position.set(faceSign * 2.2, 0.75, 0);
        door.rotation.y = faceSign * (Math.PI / 2);
        cabin.add(door);

        return cabin;
    }

    _createCastIronLamppostAndFence(side) {
        const group = new THREE.Group();

        [-2.5, 0, 2.5].forEach(zOff => {
            const post = new THREE.Mesh(this.geoPost, this.mats.matCandyGloss);
            post.position.set(0, 0.625, zOff);
            post.castShadow = true;
            group.add(post);

            const finial = new THREE.Mesh(this.geoFinial, this.mats.matGoldMetallic);
            finial.position.set(0, 1.28, zOff);
            group.add(finial);
        });

        const rail = new THREE.Mesh(this.geoRail, this.matPineBark);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(0, 0.95, 0);
        group.add(rail);

        const lx = side * 0.6;
        const base = new THREE.Mesh(this.geoLampBase, this.matCastIron);
        base.position.set(lx, 0.3, 0);
        group.add(base);

        const shaft = new THREE.Mesh(this.geoLampShaft, this.matCastIron);
        shaft.position.set(lx, 2.35, 0);
        shaft.castShadow = true;
        group.add(shaft);

        const lantern = new THREE.Mesh(this.geoLantern, this.matLanternGlass);
        lantern.position.set(lx, 4.65, 0);
        group.add(lantern);

        const cap = new THREE.Mesh(this.geoLampCap, this.matCastIron);
        cap.position.set(lx, 5.1, 0);
        group.add(cap);

        const halo = new THREE.Mesh(this.geoLampHalo, this.matHalo);
        halo.position.set(lx, 4.65, 0);
        group.add(halo);

        return { group, localLampPos: new THREE.Vector3(lx, 4.5, 0) };
    }

    spawnSceneryRow(zPos) {
        this.rowIndex++;
        const rowGroup = new THREE.Group();
        rowGroup.position.z = zPos;
        const edgeX = 10.2 / 2 + 0.25;

        [-1, 1].forEach(side => {
            const { group, localLampPos } = this._createCastIronLamppostAndFence(side);
            group.position.set(side * edgeX, 0, 0);
            rowGroup.add(group);
            this.lampPosts.push({ rowGroup, group, localLampPos, phase: Math.random() * 10 });

            if ((this.rowIndex + (side > 0 ? 2 : 0)) % 5 === 0) {
                const cabin = this.santaHouseTemplate
                    ? this.santaHouseTemplate.clone()
                    : this._createCozyCabin(side);
                cabin.position.set(side * (edgeX + 9.2 + Math.random() * 2.5), 0, 0);
                if (this.santaHouseTemplate) {
                    cabin.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
                }
                rowGroup.add(cabin);
                this.cabinSlots.push({
                    rowGroup,
                    mesh: cabin,
                    side,
                    replaced: Boolean(this.santaHouseTemplate)
                });
            }

            for (let i = 0; i < 2; i++) {
                const tree = this._createPineTree((i + this.rowIndex) % 2 === 0);
                const sc = 0.8 + Math.random() * 0.8;
                tree.scale.set(sc, sc * (0.9 + Math.random() * 0.25), sc);
                tree.position.set(
                    side * (edgeX + 2.6 + Math.random() * 11),
                    0,
                    (Math.random() - 0.5) * 7.5
                );
                tree.rotation.y = Math.random() * Math.PI * 2;
                rowGroup.add(tree);
            }

            // Place rigged animated stags in the forest outside the fences (4 pooled stags total)
            if ((this.rowIndex + (side > 0 ? 1 : 0)) % 10 === 0) {
                const slot = {
                    rowGroup,
                    side,
                    position: new THREE.Vector3(
                        side * (edgeX + 4.2 + Math.random() * 8.0),
                        0,
                        (Math.random() - 0.5) * 5.0
                    ),
                    rotationY: Math.random() * Math.PI * 2,
                    spawned: false
                };
                this.stagSlots.push(slot);
                if (this.stagTemplate) {
                    this._spawnRiggedStagInstance(slot);
                }
            }
        });

        this.scene.add(rowGroup);
        this.sceneryObjects.push(rowGroup);
    }

    populateInitialScenery() {
        if (this.sceneryObjects.length === 20) {
            for (let i = 0; i < this.sceneryObjects.length; i++) {
                this.sceneryObjects[i].position.z = 18 - i * 10;
            }
            return;
        }
        this.sceneryObjects.forEach(o => this.scene.remove(o));
        this.sceneryObjects.length = 0;
        this.lampPosts.length = 0;
        this.rowIndex = 0;
        for (let i = 0; i < 20; i++) {
            this.spawnSceneryRow(18 - i * 10);
        }
    }

    setSnowDensity(ratio) {
        this.snowMistLayer.activeCount = Math.max(40, Math.floor(this.snowMistLayer.count * ratio));
        this.snowFlakeLayer.activeCount = Math.max(25, Math.floor(this.snowFlakeLayer.count * ratio));
        this.snowMistLayer.points.geometry.setDrawRange(0, this.snowMistLayer.activeCount);
        this.snowFlakeLayer.points.geometry.setDrawRange(0, this.snowFlakeLayer.activeCount);
    }

    update(dt, time, forwardSpeed, santaX, isPlaying) {
        // Update rigged stag forest wandering & animations only when within visible range
        for (let i = 0; i < this.stagAgents.length; i++) {
            const agent = this.stagAgents[i];
            const rz = agent.rowGroup.position.z;
            if (rz < -115 || rz > 20) continue;
            if (agent.mixer) agent.mixer.update(dt);

            agent.turnTimer -= dt;
            if (agent.turnTimer <= 0) {
                agent.turnTimer = 1.6 + Math.random() * 2.8;
                agent.turnRate = (Math.random() - 0.5) * 0.9;
            }

            agent.heading += agent.turnRate * dt;
            const vx = Math.sin(agent.heading) * agent.walkSpeed;
            const vz = Math.cos(agent.heading) * agent.walkSpeed;

            let nx = agent.mesh.position.x + vx * dt;
            let nz = agent.mesh.position.z + vz * dt;

            // Keep strictly inside the forest bounds outside the fence
            const minX = agent.side > 0 ? agent.minAbsX : -agent.maxAbsX;
            const maxX = agent.side > 0 ? agent.maxAbsX : -agent.minAbsX;
            if (nx < minX || nx > maxX) {
                nx = THREE.MathUtils.clamp(nx, minX, maxX);
                agent.heading = Math.atan2(-vx, vz);
            }
            if (nz < -4.2 || nz > 4.2) {
                nz = THREE.MathUtils.clamp(nz, -4.2, 4.2);
                agent.heading = Math.atan2(vx, -vz);
            }

            agent.mesh.position.x = nx;
            agent.mesh.position.z = nz;
            agent.mesh.rotation.y = agent.heading;
        }

        // Star twinkle & subtle aurora wave
        this.starMat.opacity = 0.65 + Math.sin(time * 2.1) * 0.25;
        this.auroraMat.opacity = 0.11 + Math.sin(time * 0.7) * 0.04;

        // Multi-depth falling snow
        const forwardAdv = isPlaying ? forwardSpeed * dt : 5 * dt;
        const layers = [this.snowMistLayer, this.snowFlakeLayer];
        for (let l = 0; l < layers.length; l++) {
            const layer = layers[l];
            const posAttr = layer.points.geometry.attributes.position;
            for (let i = 0; i < layer.activeCount; i++) {
                let y = posAttr.getY(i) - layer.vels[i] * dt;
                let x = posAttr.getX(i) + Math.sin(time * 1.4 + i) * 0.45 * dt;
                let z = posAttr.getZ(i) + forwardAdv * 0.55;
                if (y < 0) y = 27;
                if (z > 16) z = -layer.spreadZ + 16;
                posAttr.setXYZ(i, x, y, z);
            }
            posAttr.needsUpdate = true;
        }

        // Zero-allocation nearest 4 lampposts update
        for (let i = 0; i < 4; i++) {
            this.nearestLamps[i] = null;
            this.nearestDists[i] = Infinity;
        }
        for (let i = 0; i < this.lampPosts.length; i++) {
            const lp = this.lampPosts[i];
            const lz = lp.rowGroup.position.z;
            if (lz < 14 && lz > -45) {
                const d = Math.abs(lz);
                for (let k = 0; k < 4; k++) {
                    if (d < this.nearestDists[k]) {
                        for (let s = 3; s > k; s--) {
                            this.nearestDists[s] = this.nearestDists[s - 1];
                            this.nearestLamps[s] = this.nearestLamps[s - 1];
                        }
                        this.nearestDists[k] = d;
                        this.nearestLamps[k] = lp;
                        break;
                    }
                }
            }
        }
        for (let i = 0; i < this.activeLampLights.length; i++) {
            const pl = this.activeLampLights[i];
            const lp = this.nearestLamps[i];
            if (lp) {
                pl.position.set(
                    lp.group.position.x + lp.localLampPos.x,
                    lp.localLampPos.y,
                    lp.rowGroup.position.z
                );
                pl.intensity = 1.25 + Math.sin(time * 14 + lp.phase) * 0.18 + Math.cos(time * 23 + lp.phase) * 0.12;
            } else {
                pl.intensity = 0;
            }
        }

        if (isPlaying) {
            for (let i = 0; i < this.sceneryObjects.length; i++) {
                const row = this.sceneryObjects[i];
                row.position.z += forwardSpeed * dt;
                if (row.position.z > 24) {
                    row.position.z -= 200;
                }
            }
        }

        for (let i = 0; i < this.mountainLayers.length; i++) {
            const ml = this.mountainLayers[i];
            ml.group.position.x = -santaX * ml.factor;
        }
    }
}
