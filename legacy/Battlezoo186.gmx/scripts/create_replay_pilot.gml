var id_number = argument0
var team = real(argument1);
var xx = real(argument2);
var yy = real(argument3);
var data_index = argument4;

var player = instance_create(xx, yy, obj_man_2);

    player.team = team;
    player.data_index = data_index
determine_color(player);
if team = 1
{
    global.blue_p = player.id
}
else if team = 2
{
    global.red_p = player.id
}

with player
{
    init_pilot(self.id);
}