var size = argument0
var life = argument1

var new_anim = instance_create(x,y,obj_explosion_graphic_1);

new_anim.size = size;
new_anim.alarm[1] = life;

var new_anim = instance_create(x,y,obj_explosion_graphic_2);

new_anim.size = size;
new_anim.alarm[1] = life;


var r = ceil(random(3));
queue_sound(new_anim,"explode_" + string(r), 1);