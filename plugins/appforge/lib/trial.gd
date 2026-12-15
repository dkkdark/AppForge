extends SceneTree

func _initialize():
    call_deferred("exercise")

func exercise():
    var spec = JSON.parse_string(FileAccess.get_file_as_string("res://trial.json"))
    for dims in [Vector2i(390,844),Vector2i(768,1024)]:
        root.size = dims
        await process_frame
        await process_frame
        for variant in range(2):
            var study = load("res://study.gd").new()
            root.add_child(study)
            study.prepare(variant)
            for i in range(spec.steps.size()):
                var step = spec.steps[i]
                if i > 0:
                    var pos = Vector2(step.tap[0],step.tap[1]) * Vector2(dims)
                    for down in [true,false]:
                        if not down:
                            for extra in range(int(step.get("holdFrames",0))):
                                await process_frame
                            for target in step.get("drag",[]):
                                var movement = InputEventScreenDrag.new()
                                movement.position = Vector2(target[0],target[1]) * Vector2(dims)
                                movement.relative = movement.position - pos
                                pos = movement.position
                                root.push_input(movement,true)
                                await process_frame
                        var event = InputEventScreenTouch.new()
                        event.pressed = down
                        event.position = pos
                        root.push_input(event,true)
                        await process_frame
                await process_frame
                await RenderingServer.frame_post_draw
                var answer = str(study.observe())
                if answer != step.expect:
                    printerr("State mismatch ",step.id," expected ",step.expect," got ",answer)
                    quit(2)
                    return
                var frame = root.get_texture().get_image()
                if frame.get_size() != dims or frame.save_png("res://%d-%d-%d.png" % [variant,dims.x,i]) != OK:
                    printerr("Unexpected viewport ",frame.get_size())
                    quit(3)
                    return
                print("PASS ",variant," ",dims.x," ",step.id," ",answer)
            # Exit the draw callback before freeing the node. Some studies
            # request redraw from their own _process while the window is hidden.
            await process_frame
            study.free()
    quit()
